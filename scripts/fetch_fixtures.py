"""Fetch permitted open-licence chest X-ray fixtures into git-ignored xrays_extended/.

Sources (all open-access / open-research):
1. TorchXRayVision test fixtures (mlmed/torchxrayvision tests/):
   - 16747_3_1.jpg, covid-19-pneumonia-58-prior.jpg
2. IEEE8023 COVID ChestX-ray Dataset (CC BY-SA / CC BY-NC-SA / CC BY-NC-ND):
   - PA: ARDSSevere.png, covid-19-pneumonia-15-PA.jpg, covid-19-pneumonia-7-PA.jpg, covid-19-pneumonia-14-PA.png
   - AP: jkms-35-e79-g001-l-a.jpg, jkms-35-e79-g001-l-b.jpg, jkms-35-e79-g001-l-c.jpg,
         1-s2.0-S0929664620300449-gr2_lrg-a.jpg, 1-s2.0-S0929664620300449-gr2_lrg-b.jpg,
         covid-19-pneumonia-2.jpg, covid-19-pneumonia-12.jpg, acute-respiratory-distress-syndrome-ards.jpg
3. Derived JPEG (quality 70, 85, 95) and multi-resolution (384px, 768px) variants from NIH fixture 1.
"""

import os
import urllib.request
from PIL import Image as PILImage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
EXT_DIR = os.path.join(ROOT, "backend", "tests", "fixtures", "xrays_extended")
BASE_DIR = os.path.join(ROOT, "backend", "tests", "fixtures", "xrays")

URLS = {
    # TorchXRayVision open test fixtures
    "xrv_16747_3_1.jpg": "https://raw.githubusercontent.com/mlmed/torchxrayvision/master/tests/16747_3_1.jpg",
    "xrv_covid58_prior.jpg": "https://raw.githubusercontent.com/mlmed/torchxrayvision/master/tests/covid-19-pneumonia-58-prior.jpg",
    # IEEE8023 PA views
    "pa_ARDSSevere.png": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/ARDSSevere.png",
    "pa_covid15.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/covid-19-pneumonia-15-PA.jpg",
    "pa_covid7.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/covid-19-pneumonia-7-PA.jpg",
    "pa_covid14.png": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/covid-19-pneumonia-14-PA.png",
    # IEEE8023 AP views
    "ap_jkms_a.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/jkms-35-e79-g001-l-a.jpg",
    "ap_jkms_b.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/jkms-35-e79-g001-l-b.jpg",
    "ap_jkms_c.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/jkms-35-e79-g001-l-c.jpg",
    "ap_s0929_a.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/1-s2.0-S0929664620300449-gr2_lrg-a.jpg",
    "ap_s0929_b.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/1-s2.0-S0929664620300449-gr2_lrg-b.jpg",
    "ap_covid2.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/covid-19-pneumonia-2.jpg",
    "ap_covid12.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/covid-19-pneumonia-12.jpg",
    "ap_ards.jpg": "https://raw.githubusercontent.com/ieee8023/covid-chestxray-dataset/master/images/acute-respiratory-distress-syndrome-ards.jpg",
}


def main() -> None:
    os.makedirs(EXT_DIR, exist_ok=True)
    for fname, url in URLS.items():
        dest = os.path.join(EXT_DIR, fname)
        if not os.path.exists(dest):
            print(f"Downloading {fname}...")
            req = urllib.request.Request(url, headers={"User-Agent": "RESPONDA-Fixtures/1.0"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                with open(dest, "wb") as f:
                    f.write(resp.read())
        else:
            print(f"Cached {fname}")

    # Generate JPEG quality 70, 85, 95 and resized (384x384, 768x768) variants from NIH fixture 1
    nih1 = os.path.join(BASE_DIR, "00000001_000.png")
    if os.path.exists(nih1):
        img = PILImage.open(nih1).convert("L")
        for q in (70, 85, 95):
            out = os.path.join(EXT_DIR, f"nih1_q{q}.jpg")
            if not os.path.exists(out):
                img.save(out, format="JPEG", quality=q)
        for sz in (384, 768):
            out = os.path.join(EXT_DIR, f"nih1_{sz}px.png")
            if not os.path.exists(out):
                img.resize((sz, sz)).save(out, format="PNG")

    print(f"Done. Total files in {EXT_DIR}: {len(os.listdir(EXT_DIR))}")


if __name__ == "__main__":
    main()
