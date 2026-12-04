"""Fit CC0 MakeHuman people to the game's authored arm/leg rest frames.

blender -b -t 2 -P tools/build-character-assets.py -- --sources /path/to/sources
The input file hashes and the asset fetch command are in web/assets/characters/.
"""

import argparse
import hashlib
import json
import math
import re
import struct
import sys
from dataclasses import dataclass, replace
from pathlib import Path

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parents[1]
ATLAS = 2048
RECT = {
    "cloth": (0, 0, 1280, 1280),
    "head": (1280, 0, 768, 896),
    "skin": (1280, 896, 768, 384),
    "gear": (1280, 1280, 768, 384),
    "hair": (0, 1280, 768, 768),
    "boots": (768, 1280, 512, 640),
    "eyes": (1280, 1664, 384, 384),
    "brows": (1664, 1664, 384, 384),
}
# Per-component budgets retain facial anatomy at conversation distance and remove
# unseen skin. The original authoring meshes and source textures stay offline.
BUDGET = {
    "near": dict(
        head=3450, skin=1420, cloth=3480, boots=745, hair=1370, gear=1070, eyes=162, brows=113
    ),
    "mid": dict(head=375, skin=238, cloth=641, boots=142, hair=258, gear=215, eyes=72, brows=32),
    "far": dict(head=64, skin=42, cloth=127, boots=34, hair=41, gear=36, eyes=0, brows=0),
}
LOOKS = {
    "tidewatch": dict(
        kind="survivor",
        suit="male_casualsuit01",
        shoes="shoes03",
        hair="ponytail01",
        skin="skins01/skins/cutoff3d_indian_female_enhanced/indian_skin3e.png",
        blend_skin="pack/skins/middleage_asian_female/middleage_lightskinned_female_diffuse2.png",
        gear="mindfront_tactical_vest_female",
        eye="brown",
        shape={"asian-female-young": 0.76, "caucasian-female-young": 0.24},
        seed=117,
    ),
    "quay": dict(
        kind="survivor",
        suit="male_worksuit01",
        shoes="shoes02",
        hair="afro01",
        skin="skins02/skins/mindfront_skin_male_african_middleage/skin_male_african_middleage.png",
        eye="brown",
        shape={"african-male-young": 0.83, "caucasian-male-young": 0.17},
        seed=241,
    ),
    "ridge": dict(
        kind="survivor",
        suit="male_casualsuit05",
        shoes="shoes02",
        hair="short01",
        skin="skins02/skins/mindfront_aksel_skin/Aksel_Skin_diffuse.png",
        eye="brownlight",
        shape={"caucasian-male-young": 0.67, "caucasian-male-old": 0.18, "asian-male-young": 0.15},
        seed=357,
    ),
    "washed": dict(
        kind="infected",
        suit="male_casualsuit06",
        shoes="shoes03",
        hair=None,
        skin="pack/skins/old_caucasian_male/old_lightskinned_male_diffuse.png",
        eye="grey",
        shape={"caucasian-male-old": 0.73, "caucasian-male-young": 0.27},
        seed=471,
    ),
    "stranded": dict(
        kind="infected",
        suit="male_casualsuit03",
        shoes="shoes02",
        hair="short03",
        skin="skins01/skins/onlytheghosts_middle_aged_eurasian_female/middleage_eurasian_female_diffuse.png",
        eye="brown",
        shape={
            "african-female-young": 0.27,
            "asian-female-young": 0.31,
            "caucasian-female-young": 0.42,
        },
        seed=593,
    ),
}


@dataclass
class Obj:
    p: np.ndarray
    uv: np.ndarray
    f: np.ndarray
    ft: np.ndarray
    groups: np.ndarray


@dataclass
class Part:
    name: str
    p: np.ndarray
    w: np.ndarray
    uv: np.ndarray
    f: np.ndarray
    ft: np.ndarray
    image: Path
    material: int
    blend_image: Path | None = None


def obj(path):
    pos, uvs, faces, texfaces, groups = [], [], [], [], []
    name = ""
    for line in path.read_text().splitlines():
        row = line.split()
        if not row:
            continue
        if row[0] == "v":
            pos.append(tuple(map(float, row[1:4])))
        elif row[0] == "vt":
            uvs.append(tuple(map(float, row[1:3])))
        elif row[0] == "g":
            name = row[1]
        elif row[0] == "f":
            corners = [tuple(int(x) - 1 for x in p.split("/")[:2]) for p in row[1:]]
            for i in range(1, len(corners) - 1):
                tri = [corners[k] for k in (0, i, i + 1)]
                faces.append([p[0] for p in tri])
                texfaces.append([p[1] for p in tri])
                groups.append(name)
    return Obj(np.array(pos), np.array(uvs), np.array(faces), np.array(texfaces), np.array(groups))


def source_mesh(base, shapes, upstream):
    result = base.p.copy()
    for name, amount in shapes.items():
        values = np.loadtxt(upstream / (name + ".target"))
        result[values[:, 0].astype(int)] += values[:, 1:] * amount
    return result


def proxy(path, morphed):
    refs, coeffs, offsets, hidden = [], [], [], set()
    section = None
    scales = np.ones(3)
    for line in path.read_text().splitlines():
        row = line.split()
        if not row or row[0].startswith("#"):
            continue
        if row[0] in ("x_scale", "y_scale", "z_scale"):
            axis = "xyz".index(row[0][0])
            i, j = map(int, row[1:3])
            scales[axis] = abs(morphed[i, axis] - morphed[j, axis]) / float(row[3])
        elif row[0] in ("verts", "delete_verts", "weights"):
            section = row[0]
        elif row[0][0].isdigit() and section == "verts":
            if len(row) == 1:
                refs.append([int(row[0])] * 3)
                coeffs.append([1.0, 0.0, 0.0])
                offsets.append([0.0, 0.0, 0.0])
            else:
                refs.append(list(map(int, row[:3])))
                coeffs.append(list(map(float, row[3:6])))
                offsets.append(list(map(float, row[6:9])))
        elif section == "delete_verts" and row[0][0].isdigit():
            for lo, hi, single in re.findall(r"(\d+)\s*-\s*(\d+)|(\d+)", line):
                hidden.update([int(single)] if single else range(int(lo), int(hi) + 1))
    r, c = np.array(refs), np.array(coeffs)
    pos = (morphed[r] * c[:, :, None]).sum(1) + np.array(offsets) * scales
    return pos, r, c, hidden


def unit(v):
    return v / max(float(np.linalg.norm(v)), 1e-10)


def segment(a, b, target_a, target_b, scale):
    """Align one authored bone with its target while preserving its cross-section."""
    a, b, u, v = (np.asarray(t, dtype=float) for t in (a, b, target_a, target_b))
    d, e = unit(b - a), unit(v - u)
    cross = np.cross(d, e)
    skew = np.array([[0, -cross[2], cross[1]], [cross[2], 0, -cross[0]], [-cross[1], cross[0], 0]])
    rotation = np.eye(3) + skew + skew @ skew / max(1 + np.dot(d, e), 1e-8)
    axial = np.outer(d, d)
    mat = rotation @ (
        scale * (np.eye(3) - axial) + (np.linalg.norm(v - u) / np.linalg.norm(b - a)) * axial
    )
    return lambda pts: (pts - a) @ mat.T + u


def basis(down, across):
    down = unit(down)
    across = unit(across - np.dot(across, down) * down)
    return np.column_stack((down, across, np.cross(down, across)))


def bone_slot(name):
    side = name.endswith(".L")  # MakeHuman .L is positive X in a +Z-front rest.
    part = name.split(".")[0]
    if part.startswith("upperleg"):
        return 6 if side else 3
    if part.startswith("lowerleg"):
        return 7 if side else 4
    if part.startswith(("foot", "toe")):
        return 8 if side else 5
    if part.startswith("upperarm"):
        return 12 if side else 9
    if part.startswith("lowerarm"):
        return 13 if side else 10
    if part.startswith(("wrist", "metacarpal", "finger")):
        return 14 if side else 11
    if part in ("spine04", "spine05", "root", "pelvis"):
        return 0
    if part.startswith(("breast", "clavicle", "shoulder", "spine", "neck01")):
        return 1
    return 2


def retarget(base, morphed, upstream):
    rig = json.loads((upstream / "default.mhskel").read_text())
    weights = json.loads((upstream / "default_weights.mhw").read_text())["weights"]
    source_names = list(weights)
    weight = np.zeros((len(morphed), len(weights)), dtype=np.float32)
    for col, entries in enumerate(weights.values()):
        inds, values = np.array(entries).T
        weight[inds.astype(int), col] = values
    weight /= np.maximum(weight.sum(1, keepdims=True), 1e-8)

    def joint(name, end="head"):
        indices = rig["joints"][rig["bones"][name][end]]
        return morphed[indices].mean(0)

    def helper(name):
        ix = np.unique(base.f[base.groups == "joint-" + name])
        return morphed[ix].mean(0)

    visible = np.unique(base.f[base.groups == "body"])
    ground = morphed[visible, 1].min()
    crown = morphed[visible, 1].max()
    scale = 1.84 / (crown - ground)
    pelvis = (helper("l-upper-leg") + helper("r-upper-leg")) / 2
    shoulder = (helper("l-shoulder") + helper("r-shoulder")) / 2
    neck = helper("neck")
    y_src = [ground, pelvis[1], shoulder[1], neck[1], crown]
    y_dst = [0.025, 0.91, 1.48, 1.568, 1.84]
    shoulder_scale = 0.235 / abs(helper("l-shoulder")[0])

    def torso(p):
        out = p.copy()
        out[:, 0] *= np.interp(
            p[:, 1], [pelvis[1], shoulder[1], neck[1]], [scale, shoulder_scale, scale]
        )
        out[:, 1] = np.interp(p[:, 1], y_src, y_dst)
        offset = np.interp(
            p[:, 1], [pelvis[1], shoulder[1], neck[1]], [pelvis[2], shoulder[2], neck[2]]
        )
        out[:, 2] = (p[:, 2] - offset) * scale
        return out

    xforms = {n: torso for n in source_names}
    for side, sign, s in (("L", 1, "l"), ("R", -1, "r")):
        limb = lambda name: helper(s + "-" + name)
        wrist, elbow, sh = limb("hand"), limb("elbow"), limb("shoulder")
        hip, knee, ankle = limb("upper-leg"), limb("knee"), limb("ankle")
        ts = [sign * 0.235, 1.48, 0]
        te = [sign * 0.301, 1.18, 0]
        tw = np.array([sign * 0.293, 0.94, 0.022])
        th = [sign * 0.108, 0.91, 0]
        tk = [sign * 0.118, 0.51, 0.016]
        ta = np.array([sign * 0.127, 0.105, 0.006])
        by_slot = {
            3: segment(hip, knee, th, tk, scale),
            4: segment(knee, ankle, tk, ta, scale),
            9: segment(sh, elbow, ts, te, scale),
            10: segment(elbow, wrist, te, tw, scale),
        }
        toe_base = joint("toe3-1." + side)
        source_foot = basis(toe_base - ankle, np.array([sign, 0.0, 0.0]))
        target_foot = basis(np.array([0.0, -0.065, 0.124]), np.array([sign, 0.0, 0.0]))
        foot_matrix = (target_foot @ source_foot.T) * scale
        by_slot[5] = lambda p, m=foot_matrix, a=ankle, dest=ta: (p - a) @ m.T + dest
        knuckle = [joint(f"finger{i}-1." + side) for i in (2, 3, 4, 5)]
        hand_src = basis(knuckle[1] - wrist, knuckle[0] - knuckle[-1])
        hand_dst = basis(np.array([sign * 0.018, -0.89, 0.39]), np.array([0.0, 0.0, 1.0]))
        palm_matrix = hand_dst @ hand_src.T * (0.074 / np.linalg.norm(knuckle[1] - wrist))
        palm = lambda p, a=wrist, dest=tw, m=palm_matrix: (p - a) @ m.T + dest
        by_slot[11] = palm
        for n in source_names:
            if n.endswith("." + side):
                b = bone_slot(n)
                b -= 3 if side == "L" and b in (6, 7, 8, 12, 13, 14) else 0
                if b in by_slot:
                    xforms[n] = by_slot[b]
        # Curl individual phalanges inside each palm. These offline shape transforms
        # collapse to one hand joint per side after the hands are posed around a grip.
        for i in range(1, 6):
            origin = None
            spread = (3.4 - i) * 0.026
            dirs = (
                [[-sign * 0.61, -0.48, -0.55], [-sign * 0.67, 0.20, -0.71], [sign * 0.08, 0.42, -0.72]]
                if i == 1
                else [
                    [-sign * 0.45, -0.89, spread],
                    [-sign * 0.96, 0.15, spread],
                    [sign * 0.12, 0.95, spread],
                ]
            )
            for j in range(1, 4):
                name = f"finger{i}-{j}." + side
                a, b = joint(name), joint(name, "tail")
                if origin is None:
                    origin = palm(a[None, :])[0]
                tip = origin + unit(np.array(dirs[j - 1])) * np.linalg.norm(b - a) * scale
                xforms[name] = segment(a, b, origin, tip, scale)
                origin = tip

    # Do not group different finger transforms until after the rest pose is baked.
    def bind(p, fine_weight):
        total = np.zeros_like(p)
        coarse = np.zeros((len(p), 16), dtype=float)
        for col, n in enumerate(source_names):
            active = fine_weight[:, col] > 1e-5
            if active.any():
                k = fine_weight[active, col, None]
                total[active] += k * xforms[n](p[active])
                coarse[active, bone_slot(n)] += k[:, 0]
        return total, coarse

    return weight, bind


def age_infection(base, morphed):
    """Age asymmetrically sunken cheeks and lower the mouth corner in source space."""
    out = morphed.copy()

    def axis(g):
        mask = base.groups == "joint-" + g
        return morphed[np.unique(base.f[mask])].mean(0)

    eyes = (axis("l-eye") + axis("r-eye")) / 2
    half = abs(axis("l-eye")[0])
    x, y, z = (out - eyes).T
    front = np.clip((z + 0.72) / 0.67, 0, 1)
    for sign, depth in [(-1, 0.105), (1, 0.19)]:
        hollow = np.exp(-(((x - sign * half * 1.65) / 0.33) ** 2) - ((y + 0.28) / 0.30) ** 2) * front
        out[:, 2] -= depth * hollow
        out[:, 0] -= sign * 0.045 * hollow
    sag = np.exp(-(((x + 0.17) / 0.33) ** 2) - ((y + 0.62) / 0.19) ** 2) * front
    out[:, 1] -= 0.077 * sag
    return out


def torn_sleeve(points, suit, padding=0):
    x, y, z = points.T
    if suit == "male_casualsuit06":
        edge = 1.34 + 0.025 * np.sin(z * 93 + x * 41) + 0.012 * np.sin(z * 195)
        return (x < -0.195 + padding) & (y < edge + padding) & (y > 1.18 - padding)
    if suit == "male_casualsuit03":
        edge = 1.158 + 0.024 * np.sin(z * 123 + x * 25) + 0.013 * np.sin(z * 74)
        return (x > 0.209 - padding) & (y < edge + padding) & (y > 0.785 - padding)
    return np.zeros(len(points), dtype=bool)


def fitted_parts(base, source, look):
    upstream, pack = source / "upstream", source / "pack"
    morphed = source_mesh(base, look["shape"], upstream)
    if look["kind"] == "infected":
        morphed = age_infection(base, morphed)
    fine, bind = retarget(base, morphed, upstream)
    body_pose, body_weight = bind(morphed, fine)
    parts, hide = [], set()

    def accessory(name, typ, ident, material, direct_tex=None):
        path = (source / "equipment03" if name == "gear" else pack) / typ / ident
        o = obj(next(path.glob("*.obj")))
        p, refs, c, deleted = proxy(next(path.glob("*.mhclo")), morphed)
        assert len(p) == len(o.p), (ident, len(p), len(o.p))
        w = np.maximum((fine[refs] * c[:, :, None]).sum(1), 0)
        w /= np.maximum(w.sum(1, keepdims=True), 1e-8)
        p, bw = bind(p, w)
        if name == "gear":
            # Add clearance over the field shirt while retaining the vest's
            # authored pouches, webbing, zipper and shoulder profile.
            centre = np.column_stack((p[:, 0], p[:, 2] - 0.007))
            radius = np.maximum(np.linalg.norm(centre, axis=1), 0.02)
            p[:, 0] += centre[:, 0] / radius * 0.009
            p[:, 2] += centre[:, 1] / radius * 0.014
            bw[:] = 0
            bw[:, 15] = 1
        if name == "cloth" and look["kind"] == "infected":
            keep = ~torn_sleeve(p[o.f].mean(1), look["suit"])
            o.f = o.f[keep]
            o.ft = o.ft[keep]
        if name == "boots":
            # Normalize the sole to the articulated foot contact plane. Keep
            # the ankle bind still and preserve the sculpted upper boot.
            sole = p[:, 1].min()
            p[:, 1] += (0.021 - sole) * np.clip((0.105 - p[:, 1]) / (0.105 - sole), 0, 1)
        if name in ("hair", "brows", "eyes"):
            bw[:] = 0
            bw[:, 2] = 1
        if direct_tex:
            texture = direct_tex
        else:
            mat = next(path.glob("*.mhmat")).read_text()
            img = re.search(r"^diffuseTexture\s+(.+)$", mat, re.M).group(1).strip()
            texture = path / img
        parts.append(Part(name, p, bw, o.uv, o.f, o.ft, texture, material))
        if name in ("cloth", "boots"):
            hide.update(deleted)

    accessory("cloth", "clothes", look["suit"], 1)
    accessory("boots", "clothes", look["shoes"], 3)
    if look.get("gear"):
        accessory("gear", "clothes", look["gear"], 5)
    if look["hair"]:
        accessory("hair", "hair", look["hair"], 4)
    accessory("brows", "eyebrows", "eyebrow001", 4)
    accessory("eyes", "eyes", "low-poly", 7, pack / "eyes/materials" / (look["eye"] + "_eye.png"))
    skin = source / look["skin"]
    centroid = body_pose[base.f].mean(1)
    hidden = np.isin(base.f, np.array(sorted(hide))).all(1)
    limb_weight = body_weight[:, 9:15].sum(1)
    # Upper chest, neck, face, arms and hands are the only underlying anatomy
    # required by any outfit. Discard the covered trunk and legs before export.
    if look["kind"] == "infected":
        visible_arm = torn_sleeve(centroid, look["suit"], 0.065) & (limb_weight[base.f].mean(1) > 0.55)
        hidden &= ~visible_arm
    keep = (
        (base.groups == "body")
        & ~hidden
        & ((centroid[:, 1] > 1.27) | (limb_weight[base.f].mean(1) > 0.27))
    )
    uv_center = base.uv[base.ft].mean(1)
    # hm08 has two red guide globes in the body group. The fitted eye asset
    # replaces them. Keep the detailed face UV island at full atlas density.
    guide_eyes = (
        (uv_center[:, 0] < 0.156)
        & (uv_center[:, 1] > 0.545)
        & (uv_center[:, 1] < 0.637)
        & (centroid[:, 1] > 1.64)
    )
    keep &= ~guide_eyes
    head = (
        (uv_center[:, 0] > 0.638)
        & (uv_center[:, 1] > 0.145)
        & (uv_center[:, 1] < 0.824)
        & (centroid[:, 1] > 1.53)
    )
    for name, mask in [("head", keep & head), ("skin", keep & ~head)]:
        parts.append(
            Part(
                name,
                body_pose,
                body_weight,
                base.uv,
                base.f[mask],
                base.ft[mask],
                skin,
                0,
                source / look["blend_skin"] if look.get("blend_skin") else None,
            )
        )
    return parts


def gray_noise(w, h, cell, rng):
    field = rng.integers(0, 256, size=(max(2, h // cell), max(2, w // cell)), dtype=np.uint8)
    return (
        np.asarray(Image.fromarray(field).resize((w, h), Image.Resampling.BICUBIC), dtype=np.float32)
        / 255.0
    )


def bake_tile(part, look, name):
    """Grade real diffuse/AO images and project wear through the actual garment UVs."""
    x, y, rw, rh = RECT[part.name]
    pad = 5
    img = Image.open(part.image).convert("RGBA")
    if part.blend_image:
        other = Image.open(part.blend_image).convert("RGBA")
        img = Image.blend(img, other.resize(img.size, Image.Resampling.LANCZOS), 0.49)
    source_w, source_h = img.size
    if name == "washed" and part.name == "cloth":
        # Replace the original sample T-shirt's front/back maker motifs with
        # neighbouring unprinted cotton before applying wear to the garment.
        full = np.asarray(img).copy()
        for l, t, r, b in (
            (0.190, 0.111, 0.301, 0.171),
            (0.437, 0.113, 0.642, 0.208),
            (0.724, 0.140, 0.766, 0.184),
        ):
            left0, top0, right0, bottom0 = map(
                round, (l * source_w, t * source_h, r * source_w, b * source_h)
            )
            patch = full[top0:bottom0, left0:right0].copy()
            for axis in range(patch.shape[0]):
                trow = (axis + 1) / (patch.shape[0] + 1)
                patch[axis] = (1 - trow) * full[top0 - 2, left0:right0] + trow * full[
                    bottom0 + 2, left0:right0
                ]
            full[top0:bottom0, left0:right0] = patch
        img = Image.fromarray(full)
    q = part.uv[np.unique(part.ft)]
    # OpenGL y-up UVs to top-based image coordinates.
    left = max(0, math.floor(q[:, 0].min() * source_w) - 3)
    right = min(source_w, math.ceil(q[:, 0].max() * source_w) + 3)
    top = max(0, math.floor((1 - q[:, 1].max()) * source_h) - 3)
    bottom = min(source_h, math.ceil((1 - q[:, 1].min()) * source_h) + 3)
    crop = (left, top, right, bottom)

    def remap(uv):
        u = (uv[:, 0] * source_w - left) / (right - left)
        v = ((1 - uv[:, 1]) * source_h - top) / (bottom - top)
        return np.column_stack((u, v))

    tw, th = rw - pad * 2, rh - pad * 2
    texture = (
        np.asarray(img.crop(crop).resize((tw, th), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    )
    tile_uv = remap(part.uv)
    coords = np.rint(tile_uv * np.array([tw - 1, th - 1])).astype(int)
    rgba = texture.copy()
    rgb = rgba[:, :, :3]
    lum = rgb @ np.array([0.27, 0.58, 0.15], dtype=np.float32)
    rng = np.random.default_rng(look["seed"] + list(RECT).index(part.name) * 732)
    broad = gray_noise(tw, th, 55, rng)
    grain = gray_noise(tw, th, 4, rng)
    centroid = part.p[part.f].mean(1)
    cx, cy, cz = centroid.T

    def projected(fields):
        canvases = [Image.new("L", (tw, th)) for _ in fields]
        pens = [ImageDraw.Draw(v) for v in canvases]
        values = np.asarray(np.clip(fields, 0, 1) * 255, dtype=np.uint8)
        for i, tri in enumerate(coords[part.ft]):
            pts = tuple(map(int, tri.ravel()))
            for k, pen in enumerate(pens):
                pen.polygon(pts, fill=int(values[k, i]))
        return [
            np.asarray(v.filter(ImageFilter.GaussianBlur(1.8)), dtype=np.float32) / 255
            for v in canvases
        ]

    if part.name == "cloth":
        ao_path = next(part.image.parent.glob("*_ao.png"), None)
        if ao_path:
            ao = (
                np.asarray(
                    Image.open(ao_path)
                    .convert("L")
                    .crop(crop)
                    .resize((tw, th), Image.Resampling.LANCZOS),
                    dtype=np.float32,
                )
                / 255.0
            )
        else:
            ao = np.ones((th, tw), dtype=np.float32)
        # Project pant/clothing distinctions and localized mud, salt tide and cuff
        # abrasion in rest-world coordinates. Woven seams remain in the source art.
        trousers = np.clip((0.954 - cy) / 0.09, 0, 1)
        if name == "quay":
            bib = np.exp(-((cx / 0.166) ** 6)) * np.clip((1.48 - cy) / 0.16, 0, 1)
            trousers = np.maximum(trousers, bib * 0.94)
        knees = np.exp(-(((cy - 0.54) / 0.135) ** 2)) * np.clip((cz + 0.02) * 7 + 0.25, 0, 1)
        cuffs = np.exp(-(((cy - 1.00) / 0.105) ** 2)) * np.clip((np.abs(cx) - 0.20) * 11, 0, 1)
        mud = 0.54 * np.exp(-(((cy - 0.16) / 0.17) ** 2)) + 0.25 * knees + 0.23 * cuffs
        lower, grime = projected([trousers, mud])
        top_tint, leg_tint = {
            "tidewatch": ([0.82, 0.99, 0.94], [0.75, 0.80, 0.71]),
            "quay": ([1.12, 0.99, 0.80], [0.83, 0.92, 0.87]),
            "ridge": ([1.03, 0.97, 0.77], [0.72, 0.79, 0.76]),
            "washed": ([0.78, 0.79, 0.69], [0.60, 0.70, 0.67]),
            "stranded": ([0.82, 0.86, 0.78], [0.76, 0.72, 0.65]),
        }[name]
        base = rgb * (0.70 if look["kind"] == "infected" else 0.78) + lum[:, :, None] * (
            0.30 if look["kind"] == "infected" else 0.22
        )
        tint = (
            np.array(top_tint)[None, None, :] * (1 - lower[:, :, None])
            + np.array(leg_tint)[None, None, :] * lower[:, :, None]
        )
        base *= tint
        if name == "tidewatch":
            # Ocean-sprayed petrol canvas and brown denim, preserving fabric detail.
            base = base * 0.68 + (lum[:, :, None] ** 0.88) * np.array([0.52, 0.70, 0.66]) * 0.32
        if name == "quay":
            # The bib is work-worn indigo, the undershirt a dirty warm cotton.
            base *= 0.85 + 0.14 * (1 - lower[:, :, None])
        if name == "stranded":
            base = (
                base * 0.55
                + lum[:, :, None] ** 0.85 * np.array([0.74, 0.66, 0.51]) * 0.45
                + np.array([0.022, 0.020, 0.012])
            )
        master = (0.73 + 0.27 * ao) * (0.95 + 0.09 * broad + 0.025 * (grain - 0.5))
        normalfile = next(part.image.parent.glob("*_normal.png"), None)
        if normalfile:
            normal = (
                np.asarray(
                    Image.open(normalfile)
                    .convert("RGB")
                    .crop(crop)
                    .resize((tw, th), Image.Resampling.LANCZOS),
                    dtype=np.float32,
                )
                / 127.5
                - 1
            )
            curvature = np.gradient(normal[:, :, 0], axis=1) - np.gradient(normal[:, :, 1], axis=0)
            cavity = gaussian_filter(curvature, 1.1) + gaussian_filter(curvature, 3.1) * 0.7
            master *= np.clip(1 - cavity * 0.57, 0.80, 1.12)
        base *= master[:, :, None]
        stain = np.clip(grime * (0.39 + 1.12 * broad + 0.30 * grain), 0, 0.84)
        base = (
            base * (1 - 0.60 * stain[:, :, None])
            + np.array([0.155, 0.118, 0.070]) * stain[:, :, None] * 0.70
        )
        if look["kind"] == "infected":
            neck = np.exp(-(((cy - 1.44) / 0.17) ** 2) - ((cx + 0.05) / 0.14) ** 2) * np.clip(
                (cz + 0.01) * 8, 0, 1
            )
            ribs = np.exp(-(((cy - 1.17) / 0.23) ** 2) - ((cx - 0.08) / 0.075) ** 2) * np.clip(
                (cz + 0.015) * 9, 0, 1
            )
            cuff = np.exp(
                -(((np.abs(cx) - 0.275) / 0.075) ** 2)
                - ((cy - (1.34 if name == "washed" else 1.15)) / 0.08) ** 2
            )
            front = np.clip((cz + 0.014) * 10, 0, 1)
            smear = (
                np.exp(-(((cx + 0.11 + 0.10 * (cy - 1.3)) / 0.055) ** 2) - ((cy - 1.32) / 0.25) ** 2)
                * front
            )
            marks = projected([neck * 0.78 + ribs * 0.36 + cuff * 0.41 + smear * 0.3])[0] * (
                0.22 + 1.15 * broad + 0.28 * grain
            )
            base = (
                base * (1 - 0.79 * marks[:, :, None])
                + np.array([0.145, 0.072, 0.054]) * marks[:, :, None] * 0.57
            )
        rgb[:] = base
    elif part.name in ("head", "skin"):
        if look["kind"] == "infected":
            # Mottling follows the cheek, eye sockets and jaw; arms retain the same
            # exposure and bloodless tone. A mild asymmetric lip mark is localized.
            base = (
                0.28 * rgb
                + 0.72 * lum[:, :, None] * np.array([0.93, 0.95, 0.81])
                + np.array([0.015, 0.020, 0.013])
            )
            eyes = np.exp(
                -(((np.abs(cx) - 0.036) / 0.023) ** 2) - ((cy - 1.713) / 0.017) ** 2
            ) * np.clip((cz - 0.032) * 20, 0, 1)
            jaw = np.exp(-(((cx + 0.032) / 0.031) ** 2) - ((cy - 1.646) / 0.044) ** 2) * np.clip(
                (cz - 0.046) * 15, 0, 1
            )
            mask, scratch = projected([eyes * 0.70, jaw * 0.80]) if part.name == "head" else (0, 0)
            veins = np.maximum(0, (broad - 0.44) * 0.42 + (grain - 0.50) * 0.12)
            rgb[:] = base * (1 - veins[:, :, None] * 0.65) - np.stack(
                (veins * 0.015, veins * 0.031, veins * 0.020), axis=2
            )
            if part.name == "head":
                rgb[:] = rgb * (1 - mask[:, :, None] * 0.43)
                cut = scratch * (0.35 + 0.75 * broad + 0.18 * grain)
                rgb[:] = (
                    rgb * (1 - cut[:, :, None] * 0.77)
                    + np.array([0.169, 0.073, 0.059]) * cut[:, :, None] * 0.55
                )
                hollow = np.exp(-(((cx - 0.055) / 0.027) ** 2) - ((cy - 1.698) / 0.045) ** 2) * np.clip(
                    (cz - 0.06) * 20, 0, 1
                )
                bruise = projected([hollow])[0] * (0.55 + 0.40 * broad)
                rgb[:] = rgb * (1 - bruise[:, :, None] * np.array([0.39, 0.55, 0.42]))
        else:
            rgb[:] = (rgb * 0.95 + lum[:, :, None] * 0.05) * (0.985 + 0.025 * broad[:, :, None])
        if part.name == "head":
            # A short undercoat beneath opaque hair cards prevents bare triangles
            # appearing through the groom at grazing angles or after decimation.
            if look["hair"]:
                hairline = (
                    1.650
                    + 0.145 * np.clip((cz + 0.055) / 0.166, 0, 1)
                    - 0.019 * np.clip((np.abs(cx) - 0.035) / 0.05, 0, 1)
                )
                cap = np.clip((cy - hairline) / 0.014, 0, 1)
                cap = projected([cap])[0] * np.clip(0.86 + 0.20 * grain, 0, 1)
                rootcolor = (
                    np.array([0.135, 0.086, 0.064])
                    if name in ("tidewatch", "stranded")
                    else np.array([0.078, 0.069, 0.059])
                )
                rgb[:] = rgb * (1 - cap[:, :, None]) + rootcolor * cap[:, :, None] * (
                    0.77 + 0.44 * grain[:, :, None]
                )
            if look["kind"] == "survivor":
                sockets = np.exp(
                    -(((np.abs(cx) - 0.034) / 0.025) ** 2) - ((cy - 1.711) / 0.014) ** 2
                ) * np.clip((cz - 0.055) * 18, 0, 1)
                cheeks = np.exp(
                    -(((np.abs(cx) - 0.061) / 0.021) ** 2) - ((cy - 1.672) / 0.028) ** 2
                ) * np.clip((cz - 0.044) * 17, 0, 1)
                soot = projected([sockets * 0.24 + cheeks * 0.19])[0] * (
                    0.45 + 0.70 * broad + 0.22 * grain
                )
                rgb[:] = (
                    rgb * (1 - soot[:, :, None] * 0.55)
                    + np.array([0.11, 0.086, 0.062]) * soot[:, :, None] * 0.20
                )
            if name == "ridge":
                beard = (
                    np.clip((1.687 - cy) / 0.034, 0, 1)
                    * np.clip((cy - 1.595) / 0.025, 0, 1)
                    * np.clip((cz + 0.002) * 11, 0, 1)
                )
                beard *= np.clip((np.abs(cx) + np.maximum(0, 1.643 - cy) * 3 - 0.016) / 0.026, 0, 1)
                beard = projected([beard])[0] * (
                    0.22 + 0.25 * broad + 0.32 * np.maximum(0, grain - 0.43)
                )
                rgb[:] = (
                    rgb * (1 - beard[:, :, None] * 0.66)
                    + np.array([0.14, 0.12, 0.10]) * beard[:, :, None] * 0.28
                )
        # Retain only visible UV islands, including bleed. Covered body texture and
        # anatomy cannot appear in the game asset or its independently viewable atlas.
        mask = Image.new("L", (tw, th))
        pen = ImageDraw.Draw(mask)
        for tri in coords[part.ft]:
            pen.polygon(tuple(map(int, tri.ravel())), fill=255)
        used = np.asarray(mask.filter(ImageFilter.MaxFilter(13)), dtype=float) / 255.0
        rgba[:, :, 3] = 1
        rgb[:] = rgb * used[:, :, None] + np.array([0.19, 0.16, 0.14]) * (1 - used[:, :, None])
    elif part.name == "hair":
        rgb[:] = rgb * (0.79 if name == "tidewatch" else 0.87)
        # Small strands recede at game resolution. Preserve coverage on the primary
        # cards without enabling blended material sorting across a moving crowd.
        rgba[:, :, 3] = np.minimum(1, rgba[:, :, 3] * 1.20)
    elif part.name == "eyes":
        # The eye globe is opaque. Transparent texels in source ophthalmic material
        # represent the external clear layer and get a neutral sclera underneath.
        alpha = rgba[:, :, 3:4]
        rgb[:] = rgb * alpha + np.array([0.78, 0.75, 0.66]) * (1 - alpha)
        rgba[:, :, 3] = 1
        iris = np.clip((rgb[:, :, 0] - rgb[:, :, 2] - 0.12) * 2.7, 0, 1)
        rgb[:] = rgb * (1 - iris[:, :, None] * np.array([0.28, 0.07, 0.0]))
        if look["kind"] == "infected":
            rgb[:] = rgb * 0.78 + np.array([0.45, 0.46, 0.40]) * 0.22
    elif part.name == "gear":
        rgb[:] = (rgb * 0.78 + lum[:, :, None] * np.array([0.91, 0.83, 0.62]) * 0.22) * (
            0.89 + 0.17 * broad[:, :, None]
        )
    elif part.name == "boots":
        rgb[:] = (rgb * 0.78 + lum[:, :, None] * 0.22) * (0.73 + 0.24 * broad[:, :, None]) + np.array(
            [0.025, 0.019, 0.013]
        )
    elif part.name == "brows":
        # Muted brown eyebrow tips remain visible without a hard black arc.
        alpha = rgba[:, :, 3:4]
        tint = (
            np.array([0.29, 0.18, 0.13])
            if name in ("tidewatch", "stranded")
            else np.array([0.22, 0.15, 0.105])
        )
        rgb[:] = rgb * 0.49 + tint * (0.72 + 0.25 * (1 - alpha))
    tile = Image.fromarray(np.uint8(np.clip(rgba, 0, 1) * 255))
    # Replicate the border over five texels to prevent mipmap seams across tiles.
    out = Image.new("RGBA", (rw, rh))
    out.paste(tile, (pad, pad))
    out.paste(tile.crop((0, 0, 1, th)).resize((pad, th)), (0, pad))
    out.paste(tile.crop((tw - 1, 0, tw, th)).resize((pad, th)), (tw + pad, pad))
    out.paste(out.crop((0, pad, rw, pad + 1)).resize((rw, pad)), (0, 0))
    out.paste(out.crop((0, pad + th - 1, rw, pad + th)).resize((rw, pad)), (0, pad + th))
    tile_uv[:, 0] = (x + pad + 0.5 + tile_uv[:, 0] * (tw - 1)) / ATLAS
    tile_uv[:, 1] = 1 - (y + pad + 0.5 + tile_uv[:, 1] * (th - 1)) / ATLAS
    part.uv = tile_uv
    return out


def make_object(part):
    # Compact the authoring mesh to referenced points before Blender decimation.
    used, remap = np.unique(part.f.ravel(), return_inverse=True)
    triangles = remap.reshape((-1, 3))
    mesh = bpy.data.meshes.new(part.name)
    mesh.from_pydata(part.p[used].tolist(), [], triangles.tolist())
    mesh.update()
    obj = bpy.data.objects.new(part.name, mesh)
    bpy.context.collection.objects.link(obj)
    uv = mesh.uv_layers.new(name="atlas")
    uv.data.foreach_set("uv", np.asarray(part.uv[part.ft], dtype=np.float32).ravel())
    for i in range(10):
        mesh.materials.append(bpy.data.materials.get(str(i)) or bpy.data.materials.new(str(i)))
    materials = np.full(len(part.f), part.material, dtype=np.int32)
    if part.name == "cloth":
        materials[part.p[part.f].mean(1)[:, 1] < 0.95] = 2
    mesh.polygons.foreach_set("material_index", materials)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(part.f), dtype=bool))
    w = part.w[used]
    for i in range(16):
        vg = obj.vertex_groups.new(name="bone" + str(i))
        for vertex in np.flatnonzero(w[:, i] > 0.002):
            vg.add([int(vertex)], float(w[vertex, i]), "REPLACE")
    return obj


def distant_vest(part):
    # A field vest has scores of disconnected zipper teeth and buckle loops.
    # Blender retains at least one triangle per component when collapsing it.
    # Retain the largest fabric panels by actual area before distant reduction.
    edge = np.concatenate((part.f[:, [0, 1]], part.f[:, [1, 2]], part.f[:, [2, 0]]))
    graph = coo_matrix(
        (np.ones(len(edge), dtype=np.uint8), (edge[:, 0], edge[:, 1])), shape=(len(part.p), len(part.p))
    )
    _, component = connected_components(graph, directed=False)
    component = component[part.f[:, 0]]
    positions = part.p[part.f]
    area = np.linalg.norm(
        np.cross(positions[:, 1] - positions[:, 0], positions[:, 2] - positions[:, 0]), axis=1
    )
    areas = np.bincount(component, weights=area)
    selected = np.isin(component, np.argsort(areas)[-5:])
    return make_object(replace(part, f=part.f[selected], ft=part.ft[selected]))


def reduced(obj, budget):
    original = len(obj.data.polygons)
    modifier = None
    if original > budget:
        modifier = obj.modifiers.new(name="distance reduction", type="DECIMATE")
        modifier.ratio = max(0.0001, min(1, budget / original))
        modifier.use_collapse_triangulate = True
    depsgraph = bpy.context.evaluated_depsgraph_get()
    final = obj.evaluated_get(depsgraph)
    mesh = final.to_mesh(preserve_all_data_layers=True, depsgraph=depsgraph)
    mesh.calc_loop_triangles()
    return final, mesh, modifier


def serialize(lod, objects, path):
    verts = bytearray()
    indices = []
    counts = {}
    for name, regular, distant in objects:
        ob = distant if lod in ("mid", "far") and distant is not None else regular
        maximum = BUDGET[lod][name]
        if not maximum:
            continue
        owner, mesh, mod = reduced(ob, maximum)
        idxmap = {}
        materials = mesh.materials
        uv = mesh.uv_layers.active.data
        rings = mesh.vertices
        bone_pairs = []
        for v in rings:
            influences = sorted([(g.weight, g.group) for g in v.groups if g.weight > 0], reverse=True)[
                :2
            ]
            if not influences:
                raise ValueError(f"unskinned vertex {name}")
            if len(influences) == 1:
                bone_pairs.append((influences[0][1], influences[0][1], 0))
            else:
                (a, ia), (b, ib) = influences
                bone_pairs.append((ia, ib, round(255 * b / (a + b))))
        count = 0
        for tri in mesh.loop_triangles:
            prev = len(indices)
            mat = int(materials[tri.material_index].name)
            for i, lp in zip(tri.vertices, tri.loops):
                u, v = uv[lp].uv
                uq, vq = np.clip(np.rint(np.array([u, v]) * 65535), 0, 65535).astype(int)
                vert = rings[i]
                # A collapsed two-sided buckle can have exactly opposed surface
                # normals. Keep its two flat sides distinct in that case.
                flat = tuple(tri.normal) if vert.normal.length_squared < 0.25 else ()
                key = (i, uq, vq, mat, flat)
                if key not in idxmap:
                    direction = flat or tuple(vert.normal)
                    normal = np.rint(np.clip(direction, -1, 1) * 127).astype(int)
                    if np.linalg.norm(normal) < 125:
                        raise ValueError(f"Undefined character normal on {name} at LOD {lod}")
                    pos = vert.co[:]
                    if not np.isfinite(pos).all():
                        raise ValueError("Invalid geometry")
                    idxmap[key] = len(verts) // 24
                    verts.extend(
                        struct.pack("<3f3bB2H4B", *pos, *normal, mat, uq, vq, *bone_pairs[i], 0)
                    )
                indices.append(idxmap[key])
            assert len(indices) == prev + 3
            count += 1
        counts[name] = count
        owner.to_mesh_clear()
        if mod:
            ob.modifiers.remove(mod)
    n = len(verts) // 24
    assert n < 65536 and 0 < len(indices) <= 36000 and min(indices) >= 0 and max(indices) < n
    assert len(indices) // 3 <= {"near": 12000, "mid": 2000, "far": 360}[lod], (lod, counts)
    packed = (
        struct.pack("<4sIII", b"ZAC1", n, len(indices), 24)
        + verts
        + np.array(indices, dtype="<u2").tobytes()
    )
    path.write_bytes(packed)
    print(path.name, n, len(indices) // 3, counts, flush=True)
    return {"vertices": n, "triangles": len(indices) // 3, "bytes": len(packed)}


def verify_inputs(directory):
    lock = json.loads((HERE / "web/assets/characters/source-lock.json").read_text())
    for group in lock["upstreams"]:
        for entry in group["files"]:
            relative = (
                Path(entry["path"])
                if group["type"] == "raw"
                else Path(group["folder"]) / entry["member"]
            )
            with (directory / relative).open("rb") as handle:
                if hashlib.file_digest(handle, "sha256").hexdigest() != entry["sha256"]:
                    raise ValueError(f"Character authoring input changed: {relative}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--sources", required=True, type=Path)
    p.add_argument("--output", type=Path, default=HERE / "web/assets/characters")
    p.add_argument("--only", choices=LOOKS)
    args = p.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    verify_inputs(args.sources)
    args.output.mkdir(parents=True, exist_ok=True)
    base = obj(args.sources / "base.obj")
    for name, look in LOOKS.items():
        if args.only and args.only != name:
            continue
        print("Building", name, flush=True)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        parts = fitted_parts(base, args.sources, look)
        atlas = Image.new("RGBA", (ATLAS, ATLAS), (40, 39, 34, 255))
        objects = []
        for part in parts:
            tile = bake_tile(part, look, name)
            atlas.paste(tile, RECT[part.name][:2])
            objects.append(
                (part.name, make_object(part), distant_vest(part) if part.name == "gear" else None)
            )
        atlas.save(args.output / (name + ".webp"), "WEBP", quality=89, method=5, alpha_quality=97)
        for level in BUDGET:
            serialize(level, objects, args.output / (name + "-" + level + ".zac"))
    # A bench may rebuild one look. Publish manifest only once all required LODs
    # actually exist so a cold browser never sees a partially built wardrobe.
    entries = []
    for name, look in LOOKS.items():
        refs = {lod: name + "-" + lod + ".zac" for lod in BUDGET}
        atlas = name + ".webp"
        if not all((args.output / file).is_file() for file in [atlas, *refs.values()]):
            return
        entries.append({"id": name, "kind": look["kind"], "atlas": atlas, "lods": refs})
    (args.output / "manifest.json").write_text(
        json.dumps({"version": 1, "credits": "CREDITS.md", "looks": entries}, indent=2) + "\n"
    )


if __name__ == "__main__":
    main()
