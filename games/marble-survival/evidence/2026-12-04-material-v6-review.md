# Material v6 candidate — native and independent review pending

The candidate04 portraits made the same-palette enamel, alloy and ceramic look
similarly glossy. The broad identifying motifs were distinguishable, but the
material labels were not supported by a convincing visible finish difference.

The material-only revision keeps the existing course, venue, light rig, identity
motifs, map dimensions and resource counts. It changes the underlying finish
profiles: dielectric enamel and lacquer, an uncoated rougher alloy, and a less
glossy ceramic. Ivory and ink portions now follow those substrates instead of
assigning the same partially metallic finish to every family. Fine roughness
variation is placed in the linear property map instead of painted highlights.
Hardware tiers can use directional alloy response and subtle ceramic thin-film
response. Software rendering keeps those extra shader features disabled.

A transmitting quality-tier shell explicitly uses a dielectric metalness and
lower roughness; leaving that tier restores the opaque map multipliers. The
existing software and quality eligibility for transmission is unchanged. No
new textures, meshes or per-frame simulation work were added.

Before source SHA-256:
`709f6b1db922eb91d02033c438b7dd174ea9eb3f14d0608a10aade54117ee429`

Candidate `public/complete-runtime/coastal-art.js` SHA-256:
`cad560596cf9d933a64b6710587e2d228315fb4e5d4cd7676205a9efa1bc7aa0`

Verification: syntax check and the existing render-construction/identity/
resource-disposal suites passed 27/27. These construct real Three objects with
a command-recording canvas; they do not render pixels or establish material
quality, glass quality, frame performance or GPU resource stability.

The next exact-source native capture must compare the same three competitor
portraits and moving marbles under the same lighting and quality settings.
An independent critic must judge whether the finish difference is visible and
convincing. Hardware-only optical features remain unverified without a real
hardware rendering observation. Root authored this change and cannot approve
its appearance.
