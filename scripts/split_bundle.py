#!/usr/bin/env python3
"""Pecah mobility_data_bundle.json: keluarkan dua blob forecast by_province
(forecast_nataru.by_province & forecast_lebaran.by_province, ~90% ukuran bundle)
ke file terpisah agar bisa di-lazy-load saat tab forecast dibuka.

Output (semua minified):
  public/data/mobility_data_bundle.json            (core, tanpa dua blob)
  public/data/forecast_nataru_by_province.json
  public/data/forecast_lebaran_by_province.json

Bisa dijalankan ulang: bila core sudah terpecah, bundle utuh direkonstruksi
dulu dari core + file split, lalu dipecah lagi (idempotent).
Verifikasi round-trip dilakukan sebelum file apa pun ditulis; bila gagal,
script berhenti tanpa mengubah file.
"""
import copy
import gzip
import json
import sys
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "public" / "data"
CORE_PATH = DATA_DIR / "mobility_data_bundle.json"
SPLITS = {
    "forecast_nataru": DATA_DIR / "forecast_nataru_by_province.json",
    "forecast_lebaran": DATA_DIR / "forecast_lebaran_by_province.json",
}


def dump_minified(obj) -> bytes:
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def load_json(path: Path):
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def fmt(n: int) -> str:
    return f"{n / 1048576:.2f} MB"


def main() -> int:
    core = load_json(CORE_PATH)

    # Rekonstruksi bundle utuh (kasus core sudah terpecah dari run sebelumnya)
    full = copy.deepcopy(core)
    for key, split_path in SPLITS.items():
        if "by_province" not in full.get(key, {}):
            if not split_path.exists():
                print(f"ERROR: {key}.by_province tidak ada di core dan {split_path.name} tidak ditemukan.")
                return 1
            full[key]["by_province"] = load_json(split_path)

    # Pecah
    new_core = copy.deepcopy(full)
    split_objs = {}
    for key in SPLITS:
        split_objs[key] = new_core[key].pop("by_province")

    # Verifikasi round-trip: core + split digabung kembali == bundle asal
    rebuilt = copy.deepcopy(new_core)
    for key in SPLITS:
        rebuilt[key]["by_province"] = split_objs[key]
    if rebuilt != full:
        print("ERROR: round-trip tidak identik, tidak ada file yang ditulis.")
        return 1
    # Verifikasi serialisasi minified juga round-trip persis
    for name, obj in [("core", new_core), *split_objs.items()]:
        if json.loads(dump_minified(obj)) != obj:
            print(f"ERROR: serialisasi {name} tidak round-trip, tidak ada file yang ditulis.")
            return 1

    before_raw = CORE_PATH.stat().st_size
    before_gz = len(gzip.compress(CORE_PATH.read_bytes()))

    # Tulis file split dulu, core terakhir
    for key, split_path in SPLITS.items():
        split_path.write_bytes(dump_minified(split_objs[key]))
    CORE_PATH.write_bytes(dump_minified(new_core))

    print("Round-trip OK: core + split identik dengan bundle asal.")
    print(f"Bundle asal : {fmt(before_raw)} raw / {fmt(before_gz)} gzip")
    for path in [CORE_PATH, *SPLITS.values()]:
        raw = path.read_bytes()
        print(f"{path.name:42s} {fmt(len(raw))} raw / {fmt(len(gzip.compress(raw)))} gzip")
    return 0


if __name__ == "__main__":
    sys.exit(main())
