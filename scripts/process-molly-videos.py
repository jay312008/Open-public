"""
Convert Molly 3D chroma-key (magenta background) MP4 videos into clean,
transparent animated WebP assets with zero magenta halo and untouched pink nose.
"""
import os, glob, subprocess, shutil
import numpy as np
from PIL import Image, ImageFilter

SCR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/73eda89d-2cbe-4c7f-a274-3d8f63202c58/scratch/onboard_vids"
IN_DIR = os.path.join(SCR, "extracted")
OUT_DIR = "assets/images/molly"
os.makedirs(OUT_DIR, exist_ok=True)

GREET_MP4 = os.path.join(IN_DIR, "351024461_1796404091522757.mp4")
WALK_MP4 = os.path.join(IN_DIR, "151726243_1796404088998921.mp4")

def key_magenta_rgba(img: Image.Image) -> Image.Image:
    arr = np.asarray(img.convert("RGBA"), dtype=np.float32).copy()
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Sample background color from the 4 corners (median for robustness)
    corners = np.concatenate([
        arr[:8, :8, :3].reshape(-1, 3),
        arr[:8, -8:, :3].reshape(-1, 3),
        arr[-8:, :8, :3].reshape(-1, 3),
        arr[-8:, -8:, :3].reshape(-1, 3),
    ], axis=0)
    bg = np.median(corners, axis=0)

    # Magenta dominance metric: high R & B, low G
    # Distance to sampled magenta background
    dist = np.sqrt((r - bg[0])**2 + (g - bg[1])**2 + (b - bg[2])**2)
    # Also compute how "magenta-like" each pixel is: min(r, b) - g
    mag_score = np.minimum(r, b) - g

    # Background mask: hot neon magenta (R~235, G~65, B~175 -> mag_score ~110)
    # Molly's warm pink nose/cheeks have B <= G (mag_score <= 5), so mag_score > 55 is 100% safe!
    pure_magenta = (dist < 46.0) & (mag_score > 68.0)
    h, w = r.shape
    floor_zone = np.zeros((h, w), dtype=bool)
    floor_zone[int(h * 0.80):, :] = True
    floor_shadow = floor_zone & (mag_score > 26.0) & (r > 115.0) & (b > 90.0) & (g < 145.0)
    is_bg = pure_magenta | floor_shadow | ((dist < 54.0) & (mag_score > 52.0)) | (
        (mag_score > 56.0) & (r > 145.0) & (b > 115.0) & (g < 120.0)
    )

    # Flood-fill from image border
    h, w = is_bg.shape
    visited = np.zeros((h, w), dtype=bool)
    stack = []
    for x in range(w):
        if is_bg[0, x]:
            visited[0, x] = True
            stack.append((0, x))
        if is_bg[h - 1, x]:
            visited[h - 1, x] = True
            stack.append((h - 1, x))
    for y in range(h):
        if is_bg[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            stack.append((y, 0))
        if is_bg[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            stack.append((y, w - 1))

    while stack:
        cy, cx = stack.pop()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg[ny, nx]:
                visited[ny, nx] = True
                stack.append((ny, nx))

    # Also clear tiny enclosed pure-magenta holes (e.g. between headphone band & cap)
    bg_mask = visited | pure_magenta
    alpha = np.where(bg_mask, 0.0, 255.0).astype(np.float32)

    # Gentle anti-aliased edge (no aggressive erosion so snout & whiskers stay intact)
    alpha_img = Image.fromarray(alpha.astype(np.uint8), mode="L")
    soft_alpha = np.asarray(alpha_img.filter(ImageFilter.GaussianBlur(0.7)), dtype=np.float32)
    core = np.asarray(alpha_img.filter(ImageFilter.MinFilter(3)), dtype=np.float32) > 200
    final_alpha = np.where(core, 255.0, soft_alpha)

    # Despill magenta reflection on outer edge pixels
    edge_band = (final_alpha > 0) & (~core) & (mag_score > 16.0)
    if np.any(edge_band):
        spill = np.maximum(0.0, mag_score - 16.0)
        r = np.where(edge_band, np.clip(r - spill * 0.6, 0, 255), r)
        b = np.where(edge_band, np.clip(b - spill * 0.6, 0, 255), b)

    out = np.stack([r, g, b, final_alpha], axis=-1).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")

def build_anim_webp(mp4_path: str, start_s: float, dur_s: float, fps: int, out_name: str, size: int = 340):
    work = os.path.join(SCR, f"frames_{out_name}")
    if os.path.exists(work):
        shutil.rmtree(work)
    os.makedirs(work, exist_ok=True)

    # Crop centered square around Molly (height x height) and scale down
    vf = f"fps={fps},crop=ih:ih:(iw-ih)/2:0,scale={size}:{size}:flags=lanczos"
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-ss", str(start_s), "-t", str(dur_s),
            "-i", mp4_path,
            "-vf", vf,
            os.path.join(work, "f_%04d.png"),
        ],
        check=True,
    )

    frame_paths = sorted(glob.glob(os.path.join(work, "f_*.png")))
    frames = [key_magenta_rgba(Image.open(p)) for p in frame_paths]
    out_path = os.path.join(OUT_DIR, f"{out_name}.webp")
    duration_ms = int(round(1000 / fps))
    frames[0].save(
        out_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=duration_ms,
        loop=0,
        quality=82,
        method=4,
        lossless=False,
    )
    # Also save a preview frame for visual QA
    frames[min(len(frames) // 2, len(frames) - 1)].save(os.path.join(SCR, f"qa_{out_name}.png"))
    sz = os.path.getsize(out_path) / 1024
    print(f"Built {out_path}: {len(frames)} frames, {sz:.1f} KB")

build_anim_webp(GREET_MP4, start_s=0.0, dur_s=4.5, fps=14, out_name="molly_wave", size=340)
build_anim_webp(GREET_MP4, start_s=4.5, dur_s=5.2, fps=12, out_name="molly_idle", size=340)
build_anim_webp(WALK_MP4,  start_s=0.0, dur_s=3.2, fps=15, out_name="molly_walk", size=340)
