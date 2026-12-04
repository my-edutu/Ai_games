"""Build retained, alpha-cut Poly Haven ground growth and a scanned coastal tree.

blender -b -t 2 --python-exit-code 1 -P tools/build-vegetation-assets.py -- --sources /tmp/vegetation
Add --fetch to download missing locked inputs. Runtime needs only the exported files.
"""

import argparse
import ctypes
import hashlib
import json
import math
import struct
import subprocess
import sys
import tempfile
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/assets/vegetation"
U16 = 65535
LEVELS = ("near", "mid", "far")

# An orthographic, depth-tested offline material baker. Each texel retains the
# scan's albedo, geometric/tangent normal, ambient occlusion and roughness. It
# does not bake a sun direction. The runtime can therefore relight the canopy.
RASTER = r"""
#include <math.h>
#include <stdint.h>
#include <stddef.h>
static inline float dot3(const float *a,const float *b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static inline float norm3(float *a){float r=sqrtf(dot3(a,a))+1e-15f;for(int k=0;k<3;k++)a[k]/=r;return r;}
static inline float sat(float a){return fminf(1,fmaxf(0,a));}
static inline void pixel(const uint8_t *map,int W,int H,float u,float v,float *out){
  u=(u-floorf(u))*W-.5f;v=(v-floorf(v))*H-.5f;
  int x=(int)floorf(u), y=(int)floorf(v);float fx=u-x,fy=v-y;
  int x0=(x%W+W)%W, x1=(x0+1)%W,y0=(y%H+H)%H,y1=(y0+1)%H;
  const uint8_t *a=map+4*(y0*W+x0),*b=map+4*(y0*W+x1),*c=map+4*(y1*W+x0),*d=map+4*(y1*W+x1);
  for(int i=0;i<4;i++)out[i]=((1-fx)*a[i]+fx*b[i])*(1-fy)+((1-fx)*c[i]+fx*d[i])*fy;
}
void draw(const float *verts,const uint32_t *tris,int faces,const float *axis,
          const float *limits,const uint8_t *source,const uint8_t *surface,int tw,int th,
          float *depth,uint8_t *color,uint8_t *detail,int w,int h){
 const float *right=axis,*up=axis+3,*front=axis+6;
 for(int f=0;f<faces;f++){
  const float *p[3];float x[3],y[3],z[3];
  for(int i=0;i<3;i++){
   p[i]=verts+8*tris[3*f+i];x[i]=(dot3(p[i],right)-limits[0])*limits[2];
   y[i]=(limits[1]-dot3(p[i],up))*limits[3];z[i]=dot3(p[i],front);
  }
  int l=fmaxf(0,floorf(fminf(x[0],fminf(x[1],x[2])))),r=fminf(w-1,ceilf(fmaxf(x[0],fmaxf(x[1],x[2]))));
  int t=fmaxf(0,floorf(fminf(y[0],fminf(y[1],y[2])))),b=fminf(h-1,ceilf(fmaxf(y[0],fmaxf(y[1],y[2]))));
  float det=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2]);if(fabsf(det)<.00001f)continue;
  float du1=p[1][6]-p[0][6],du2=p[2][6]-p[0][6],dv1=p[1][7]-p[0][7],dv2=p[2][7]-p[0][7];
  float T[3],B[3],den=du1*dv2-du2*dv1, inv=fabsf(den)>1e-11f ? 1.f/den:0.f;
  for(int i=0;i<3;i++){float a=p[1][i]-p[0][i],b=p[2][i]-p[0][i];T[i]=(a*dv2-b*dv1)*inv;B[i]=(-a*du2+b*du1)*inv;}
  norm3(T);norm3(B);
  for(int iy=t;iy<=b;iy++)for(int ix=l;ix<=r;ix++){
   float A=((y[1]-y[2])*(ix+.5f-x[2])+(x[2]-x[1])*(iy+.5f-y[2]))/det;
   float E=((y[2]-y[0])*(ix+.5f-x[2])+(x[0]-x[2])*(iy+.5f-y[2]))/det,F=1-A-E;
   if(A<0||E<0||F<0)continue;int i=iy*w+ix;float Z=A*z[0]+E*z[1]+F*z[2];if(Z<depth[i])continue;
   float U=A*p[0][6]+E*p[1][6]+F*p[2][6],V=A*p[0][7]+E*p[1][7]+F*p[2][7],c[4],s[4];
   pixel(source,tw,th,U,V,c);if(c[3]<91)continue;pixel(surface,tw,th,U,V,s);
   float nx=(s[0]/127.5f-1)*.42f,ny=(s[1]/127.5f-1)*.42f,n[3];
   for(int k=0;k<3;k++)n[k]=A*p[0][3+k]+E*p[1][3+k]+F*p[2][3+k]+nx*T[k]+ny*B[k];
   norm3(n);if(dot3(n,front)<0)for(int k=0;k<3;k++)n[k]*=-1;
   float divisor=fabsf(n[0])+fabsf(n[1])+fabsf(n[2])+1e-8f,ox=n[0]/divisor,oy=n[1]/divisor;
   if(n[2]<0){float old=ox;ox=(1-fabsf(oy))*(old>=0?1:-1);oy=(1-fabsf(old))*(oy>=0?1:-1);}
   for(int k=0;k<4;k++)color[4*i+k]=(uint8_t)fminf(255,c[k]+.5f);
   detail[4*i]=(uint8_t)(sat(ox*.5f+.5f)*255+.5f);detail[4*i+1]=(uint8_t)(sat(oy*.5f+.5f)*255+.5f);
   detail[4*i+2]=(uint8_t)s[2];detail[4*i+3]=(uint8_t)s[3];depth[i]=Z;
  }
 }
}
"""


@dataclass
class Surface:
    vertices: np.ndarray  # position3, normal3, source glTF UV2
    faces: np.ndarray
    color: np.ndarray
    detail: np.ndarray


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def sources(directory, download):
    lock = json.loads((OUT / "source-lock.json").read_text())
    for entry in lock["files"]:
        path = directory / entry["path"]
        if path.is_file() and digest(path) == entry["sha256"]:
            continue
        if not download:
            raise ValueError(f"Missing or changed source input {entry['path']}")
        request = urllib.request.Request(
            entry["url"], headers={"User-Agent": "Local game asset authoring/1.0"}
        )
        with urllib.request.urlopen(request, timeout=90) as conn:
            data = conn.read(entry["bytes"] + 1)
        if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
            raise ValueError(f"Source pin mismatch for {entry['path']}")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


def read_gltf(directory, name):
    desc = json.loads((directory / (name + ".gltf")).read_text())
    data = (directory / name / desc["buffers"][0]["uri"]).read_bytes()

    def accessor(index):
        a = desc["accessors"][index]
        v = desc["bufferViews"][a["bufferView"]]
        dtype = np.dtype({5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]])
        cols = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
        return np.ndarray(
            (a["count"], cols),
            dtype=dtype,
            buffer=data,
            offset=v.get("byteOffset", 0) + a.get("byteOffset", 0),
            strides=(v.get("byteStride", cols * dtype.itemsize), dtype.itemsize),
        )

    all_surfaces = []
    materials = []
    for j, m in enumerate(desc["materials"]):
        colorref = m["pbrMetallicRoughness"]["baseColorTexture"]

        def img(texture):
            image = desc["images"][desc["textures"][texture["index"]]["source"]]
            return Image.open(directory / name / image["uri"]).convert("RGB")

        base = img(colorref)
        normal = img(m["normalTexture"])
        arm = img(m["pbrMetallicRoughness"]["metallicRoughnessTexture"])
        size = (1024, 1024)
        base = base.resize(size, Image.Resampling.LANCZOS)
        normal = normal.resize(size, Image.Resampling.LANCZOS)
        arm = arm.resize(size, Image.Resampling.LANCZOS)
        alpha = Image.new("L", size, 255)
        if m.get("alphaMode", "OPAQUE") != "OPAQUE":
            stem = name + ("_leaves" if name.startswith("island_tree") else "")
            alpha = (
                Image.open(directory / name / "textures" / (stem + "_alpha_1k.jpg"))
                .convert("L")
                .resize(size, Image.Resampling.LANCZOS)
            )
        color = np.ascontiguousarray(np.dstack((np.asarray(base), np.asarray(alpha))), dtype="u1")
        n, a = np.asarray(normal), np.asarray(arm)
        detail = np.ascontiguousarray(
            np.stack((n[:, :, 0], n[:, :, 1], a[:, :, 0], a[:, :, 1]), axis=-1)
        )
        materials.append((color, detail))
    for mesh in desc["meshes"]:
        entry = []
        for p in mesh["primitives"]:
            i = p["material"]
            a = p["attributes"]
            tex = desc["materials"][i]["pbrMetallicRoughness"]["baseColorTexture"]
            uv = accessor(a["TEXCOORD_" + str(tex.get("texCoord", 0))]).copy()
            transform = tex.get("extensions", {}).get("KHR_texture_transform", {})
            uv *= np.array(transform.get("scale", [1, 1]))
            uv += np.array(transform.get("offset", [0, 0]))
            vert = np.ascontiguousarray(
                np.column_stack((accessor(a["POSITION"]), accessor(a["NORMAL"]), uv)), dtype="f4"
            )
            faces = np.ascontiguousarray(accessor(p["indices"]).reshape(-1, 3), dtype="u4")
            entry.append(Surface(vert, faces, *materials[i]))
        all_surfaces.append(entry)
    return all_surfaces


def isolated_shrub(surface):
    # This glTF contains a row of separate specimens. Identify the horizontal
    # gaps and take a whole crown with the largest vertical extent.
    x = np.unique(surface.vertices[:, 0])
    breaks = (x[:-1] + x[1:])[np.diff(x) > 0.032] / 2
    groups = np.digitize(surface.vertices[:, 0], breaks)
    best = []
    for k in np.unique(groups):
        mask = groups[surface.faces[:, 0]] == k
        p = surface.vertices[np.unique(surface.faces[mask]), :3]
        if len(p) > 64:
            best.append((np.ptp(p[:, 1]) * np.ptp(p[:, 2]), mask))
    _, mask = max(best, key=lambda option: option[0])
    idx, remap = np.unique(surface.faces[mask].ravel(), return_inverse=True)
    return Surface(
        surface.vertices[idx].copy(),
        np.asarray(remap.reshape(-1, 3), dtype="u4"),
        surface.color,
        surface.detail,
    )


def root_surfaces(parts):
    p = parts[0].vertices[:, :3]
    low = p[p[:, 1] < p[:, 1].min() + max(0.012, np.ptp(p[:, 1]) * 0.038)]
    root = np.array([np.median(low[:, 0]), p[:, 1].min(), np.median(low[:, 2])], dtype="f4")
    for part in parts:
        part.vertices[:, :3] -= root


def compile_raster(temp):
    source = Path(temp) / "raster.c"
    lib = Path(temp) / "raster.so"
    source.write_text(RASTER)
    subprocess.run(["cc", "-O2", "-shared", "-fPIC", str(source), "-o", str(lib), "-lm"], check=True)
    draw = ctypes.CDLL(str(lib)).draw
    P = ctypes.c_void_p
    I = ctypes.c_int
    draw.argtypes = [P, P, I, P, P, P, P, I, I, P, P, P, I, I]
    return draw


def dilate(color, detail):
    empty = color[:, :, 3] < 12
    if empty.all() or not empty.any():
        return color, detail
    nearest = distance_transform_edt(empty, return_distances=False, return_indices=True)
    color[empty, :3] = color[nearest[0][empty], nearest[1][empty], :3]
    detail[empty] = detail[nearest[0][empty], nearest[1][empty]]
    return color, detail


def output_maps(output, name, color, detail):
    color_path = name + "-color.webp"
    surface_path = name + "-surface.webp"
    Image.fromarray(color).save(output / color_path, "WEBP", quality=90, method=5, alpha_quality=99)
    # The fourth channel stores a numerical roughness value. WebP's transparent
    # pixel rule would lose numeric channels on smooth materials below alpha=1.
    detail[:, :, 3] = np.maximum(detail[:, :, 3], 1)
    Image.fromarray(detail).save(output / surface_path, "WEBP", lossless=True, method=4, exact=True)
    return {
        "id": name,
        "color": color_path,
        "surface": surface_path,
        "width": color.shape[1],
        "height": color.shape[0],
        "transparentFraction": round(float(np.mean(color[:, :, 3] < 32)), 5),
    }


def simplification(part, limit):
    mesh = bpy.data.meshes.new("source")
    # glTF splits vertices at UV seams. Weld positions before reduction while
    # preserving UVs on every face corner, or seams open into holes at distance.
    _, first, welded = np.unique(
        np.round(part.vertices[:, :3], 6), axis=0, return_index=True, return_inverse=True
    )
    mesh.from_pydata(part.vertices[first, :3].tolist(), [], welded[part.faces].tolist())
    mesh.update()
    ob = bpy.data.objects.new("reduce", mesh)
    bpy.context.collection.objects.link(ob)
    uv = mesh.uv_layers.new(name="source")
    uv.data.foreach_set("uv", np.ascontiguousarray(part.vertices[part.faces, 6:8], dtype="f4").ravel())
    mesh.polygons.foreach_set("use_smooth", np.ones(len(part.faces), dtype=bool))
    mod = ob.modifiers.new("retained shape", "DECIMATE")
    mod.ratio = min(1, limit / len(part.faces))
    mod.use_collapse_triangulate = True
    graph = bpy.context.evaluated_depsgraph_get()
    evaluated = ob.evaluated_get(graph)
    reduced = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=graph)
    reduced.calc_loop_triangles()
    points = []
    ids = []
    seen = {}
    for tri in reduced.loop_triangles:
        for i, c in zip(tri.vertices, tri.loops):
            vertex = reduced.vertices[i]
            uv = tuple(reduced.uv_layers.active.data[c].uv)
            key = (i, uv)
            if key not in seen:
                n = tuple(vertex.normal) if vertex.normal.length > 0.1 else tuple(tri.normal)
                seen[key] = len(points)
                points.append([*vertex.co, *n, *uv, 0])
            ids.append(seen[key])
    evaluated.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return np.array(points, dtype="f4"), np.array(ids, dtype="u4").reshape(-1, 3)


def trim_ground(vertices, faces):
    """Clip a captured soil rim at planting depth, retaining the bark UV seam."""
    points = list(vertices)
    kept = []
    for face in faces:
        out = []
        for start, end in zip(face, np.roll(face, -1)):
            a, b = vertices[start], vertices[end]
            if a[1] >= 0:
                out.append(start)
            if (a[1] >= 0) != (b[1] >= 0):
                t = -a[1] / (b[1] - a[1])
                q = a + (b - a) * t
                q[1] = 0
                q[3:6] /= max(1.0e-8, np.linalg.norm(q[3:6]))
                out.append(len(points))
                points.append(q)
        for i in range(1, len(out) - 1):
            kept.append((out[0], out[i], out[i + 1]))
    used, remap = np.unique(np.ravel(kept), return_inverse=True)
    return np.asarray(points, dtype="f4")[used], np.asarray(remap.reshape(-1, 3), dtype="u4")


def binary(output, name, geometry, height):
    points = []
    faces = []
    offset = 0
    for pp, ff in geometry:
        points.append(pp)
        faces.append(ff + offset)
        offset += len(pp)
    p = np.concatenate(points)
    f = np.concatenate(faces).astype("<u2")
    assert len(p) < 65535 and f.max() < len(p) and len(f) < 16000
    lo = p[:, :3].min(0)
    extent = np.maximum(np.ptp(p[:, :3], axis=0), 0.00001)
    dtype = np.dtype(
        [
            ("p", "<u2", 3),
            ("n", "i1", 3),
            ("kind", "u1"),
            ("uv", "<u2", 2),
            ("flex", "u1"),
            ("pad", "u1"),
        ]
    )
    assert dtype.itemsize == 16
    v = np.zeros(len(p), dtype=dtype)
    v["p"] = np.rint((p[:, :3] - lo) / extent * U16).astype("u2")
    v["n"] = np.rint(np.clip(p[:, 3:6], -1, 1) * 127)
    v["kind"] = p[:, 8]
    v["uv"] = np.rint(np.clip(p[:, 6:8], 0, 1) * U16)
    flex = np.clip(p[:, 1] / max(0.05, height), 0, 1)
    v["flex"] = np.rint(flex * flex * 255)
    payload = (
        struct.pack("<4sIII6f", b"VGT1", len(p), f.size, 16, *lo, *extent) + v.tobytes() + f.tobytes()
    )
    (output / name).write_bytes(payload)
    return {"triangles": len(f), "vertices": len(p), "bytes": len(payload)}


AXES = np.array(
    [
        [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
        [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
        [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
        [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
        [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
        [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
    ],
    dtype="f4",
)


def layered_canopy(leaf_parts, cells, atlas_size, reserved, draw):
    tile = 128
    columns, rows = atlas_size[0] // tile, atlas_size[1] // tile
    width, height = atlas_size
    color = np.zeros((height, width, 4), dtype="u1")
    detail = np.zeros_like(color)
    detail[:] = [128, 128, 225, 210]
    free = [i for i in range(rows * columns) if (i % columns, i // columns) not in reserved]
    centroids = [p.vertices[p.faces, :3].mean(1) for p in leaf_parts]
    lower = np.min([x.min(0) for x in centroids], axis=0)
    span = np.max([x.max(0) for x in centroids], axis=0) - lower
    cell = np.asarray(cells)
    memberships = []
    for center in centroids:
        coord = np.minimum(
            cell - 1, np.floor((center - lower) / np.maximum(span, 1e-6) * cell).astype(int)
        )
        memberships.append(np.ravel_multi_index(coord.T, cells))
    next_tile = 0

    def capture(masks):
        nonlocal next_tile
        subsets = [np.ascontiguousarray(p.faces[m], dtype="u4") for p, m in zip(leaf_parts, masks)]
        cloud = np.concatenate(
            [p.vertices[np.unique(f), :3] for p, f in zip(leaf_parts, subsets) if len(f)]
        )
        points = []
        faces = []
        for axes in AXES:
            slot = free[next_tile]
            next_tile += 1
            tx, ty = slot % columns * tile, slot // columns * tile
            corner = cloud @ axes.T
            lo = corner.min(0)
            hi = corner.max(0)
            overscan = np.maximum((hi - lo) * 0.022, 0.0005)
            lo -= overscan
            hi += overscan
            # About 112 samples per card. Threefold source raster sampling keeps
            # thin real twigs and serrated leaves stable under alpha test.
            border = 4
            n = (tile - 2 * border) * 3
            limits = np.array([lo[0], hi[1], n / (hi[0] - lo[0]), n / (hi[1] - lo[1])], dtype="f4")
            depth = np.full((n, n), -1e8, dtype="f4")
            color_tile = np.zeros((n, n, 4), dtype="u1")
            detail_tile = np.zeros_like(color_tile)
            detail_tile[:] = [128, 128, 220, 196]
            for p, ind in zip(leaf_parts, subsets):
                if not len(ind):
                    continue
                draw(
                    p.vertices.ctypes.data,
                    ind.ctypes.data,
                    len(ind),
                    axes.ctypes.data,
                    limits.ctypes.data,
                    p.color.ctypes.data,
                    p.detail.ctypes.data,
                    p.color.shape[1],
                    p.color.shape[0],
                    depth.ctypes.data,
                    color_tile.ctypes.data,
                    detail_tile.ctypes.data,
                    n,
                    n,
                )
            color_tile, detail_tile = dilate(color_tile, detail_tile)
            # Resize each numerical channel separately. RGBA roughness is data.
            sz = (tile - 2 * border, tile - 2 * border)

            def downsized(a):
                return np.stack(
                    [
                        np.asarray(Image.fromarray(a[:, :, k]).resize(sz, Image.Resampling.LANCZOS))
                        for k in range(4)
                    ],
                    axis=2,
                )

            q, r = downsized(color_tile), downsized(detail_tile)
            # Preserve disconnected leaves while keeping clear sky transparent.
            q[:, :, 3] = np.uint8(np.clip(q[:, :, 3].astype(float) * 1.20, 0, 255))
            q, r = dilate(q, r)
            color[ty : ty + tile, tx : tx + tile] = np.pad(
                q, ((border, border), (border, border), (0, 0)), mode="edge"
            )
            detail[ty : ty + tile, tx : tx + tile] = np.pad(
                r, ((border, border), (border, border), (0, 0)), mode="edge"
            )
            u0, u1 = (tx + border + 0.5) / width, (tx + tile - border - 0.5) / width
            v0, v1 = (ty + border + 0.5) / height, (ty + tile - border - 0.5) / height
            # The plane lies inside its own crown cell, giving independent
            # parallax and depth occlusion between neighbouring clumps.
            depth0 = np.quantile(corner[:, 2], 0.56)
            offset = len(points)
            for u, v, s, t in [
                (lo[0], hi[1], u0, v0),
                (hi[0], hi[1], u1, v0),
                (hi[0], lo[1], u1, v1),
                (lo[0], lo[1], u0, v1),
            ]:
                position = u * axes[0] + v * axes[1] + depth0 * axes[2]
                points.append([*position, *axes[2], s, t, 1])
            faces.extend([[offset, offset + 1, offset + 2], [offset, offset + 2, offset + 3]])
        return np.array(points, dtype="f4"), np.array(faces, dtype="u4")

    fine = []
    for k in range(math.prod(cells)):
        masks = [m == k for m in memberships]
        if any(np.any(m) for m in masks):
            fine.append(capture(masks))
    far = capture([np.ones(len(m), dtype=bool) for m in memberships])
    return color, detail, fine, far


def model_manifest(name, kind, atlas, stats, height, radius):
    print(name, {level: stats[level]["triangles"] for level in LEVELS}, flush=True)
    return {
        "id": name,
        "kind": kind,
        "atlas": atlas,
        "height": round(float(height), 4),
        "radius": round(float(radius), 4),
        "lods": {level: name + "-" + level + ".vgt" for level in LEVELS},
    }


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--sources", required=True, type=Path)
    args.add_argument("--output", type=Path, default=OUT)
    args.add_argument("--fetch", action="store_true")
    opt = args.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    sources(opt.sources, opt.fetch)
    out = opt.output
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    models = []
    atlases = []
    ferns = read_gltf(opt.sources, "fern_02")
    fern = ferns[0][0]
    color = np.asarray(Image.fromarray(fern.color).resize((768, 768), Image.Resampling.LANCZOS)).copy()
    surface = np.stack(
        [
            np.asarray(
                Image.fromarray(fern.detail[:, :, i]).resize((768, 768), Image.Resampling.LANCZOS)
            )
            for i in range(4)
        ],
        axis=2,
    )
    color, surface = dilate(color, surface)
    atlases.append(output_maps(out, "ferns", color, surface))
    for name, part, budgets in [
        ("fern", ferns[0][0], (1320, 390, 102)),
        ("fern-young", ferns[2][0], (700, 242, 72)),
    ]:
        root_surfaces([part])
        pos = part.vertices[:, :3]
        height = pos[:, 1].max()
        radius = np.linalg.norm(pos[:, [0, 2]], axis=1).max()
        stats = {}
        for level, n in zip(LEVELS, budgets):
            mesh = simplification(part, n)
            stats[level] = binary(out, name + "-" + level + ".vgt", [mesh], height)
        models.append(model_manifest(name, "fern", "ferns", stats, height, radius))
    shrub = isolated_shrub(read_gltf(opt.sources, "shrub_01")[0][0])
    root_surfaces([shrub])
    tree = read_gltf(opt.sources, "island_tree_02")[0]
    root_surfaces(tree)
    # The scan includes an irregular grey soil disk, up to 9cm thick. Plant
    # the living trunk at the district plane and trim the disk from all LODs.
    for part in tree:
        part.vertices[:, 1] -= 0.112
    with tempfile.TemporaryDirectory() as temp:
        draw = compile_raster(temp)
        for name, parts, counts, size, wood in [
            ("shrub", [shrub], (2, 1, 2), (768, 768), None),
            ("tree", tree[1:], (3, 2, 2), (1536, 1280), tree[0]),
        ]:
            # Reserve one tile region for actual, depth-bearing lower stems
            # or bark. Shrub leaf cards alone would lose the woody core up close.
            patch_tiles = 6 if wood else 2
            reserve = {(x, y) for y in range(patch_tiles) for x in range(patch_tiles)}
            c, s, fine, far = layered_canopy(parts, counts, size, reserve, draw)
            radius = max(np.linalg.norm(p.vertices[:, [0, 2]], axis=1).max() for p in parts)
            height = max(p.vertices[:, 1].max() for p in parts)
            stats = {}
            physical = wood
            if physical is None:
                stem_faces = shrub.faces[shrub.vertices[shrub.faces, 1].max(axis=1) < height * 0.34]
                used, remap = np.unique(stem_faces.ravel(), return_inverse=True)
                physical = Surface(
                    shrub.vertices[used].copy(),
                    np.array(remap.reshape(-1, 3), dtype="u4"),
                    shrub.color,
                    shrub.detail,
                )
            slot = patch_tiles * 128
            for dst, source in [(c, physical.color), (s, physical.detail)]:
                small = np.stack(
                    [
                        np.asarray(
                            Image.fromarray(source[:, :, i]).resize(
                                (slot - 8, slot - 8), Image.Resampling.LANCZOS
                            )
                        )
                        for i in range(4)
                    ],
                    axis=2,
                )
                dst[:slot, :slot] = np.pad(small, ((4, 4), (4, 4), (0, 0)), mode="edge")
            atlases.append(output_maps(out, name, c, s))
            for ix, level in enumerate(LEVELS):
                geometry = list(fine) if level != "far" else [far]
                if wood or level == "near":
                    trunk, tris = simplification(
                        physical, ([3200, 880, 185] if wood else [350, 0, 0])[ix]
                    )
                    if wood:
                        trunk, tris = trim_ground(trunk, tris)
                    trunk[:, 6] = (4.5 + np.clip(trunk[:, 6], 0, 1) * (slot - 9)) / size[0]
                    trunk[:, 7] = (4.5 + np.clip(trunk[:, 7], 0, 1) * (slot - 9)) / size[1]
                    geometry.append((trunk, tris))
                stats[level] = binary(out, name + "-" + level + ".vgt", geometry, height)
            models.append(model_manifest(name, name, name, stats, height, radius))
    manifest = {"version": 1, "models": models, "atlases": atlases, "credits": "CREDITS.md"}
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    export_names = ["manifest.json"]
    for model in models:
        export_names.extend(model["lods"].values())
    for atlas in atlases:
        export_names.extend([atlas["color"], atlas["surface"]])
    (out / "SHA256SUMS").write_text(
        "".join(f"{digest(out / name)}  {name}\n" for name in sorted(export_names))
    )


if __name__ == "__main__":
    main()
