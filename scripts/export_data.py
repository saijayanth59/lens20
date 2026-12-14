#!/usr/bin/env python3
"""Export data.pkl and famousbros.pkl into clean JSON assets for the web frontend.

Uses only Python 3.12 stdlib so no external pandas/numpy installation is required.
"""

from __future__ import annotations

import base64
import datetime
import json
import math
import os
import pickle
import re
import struct
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "data"


class FakeBase:
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        self.args = args
        self.kwargs = kwargs
        self.state: Any = None

    def __setstate__(self, state: Any) -> None:
        self.state = state


class FakeNDArray:
    def __init__(self, shape: tuple[int, ...] = (0,), dtype: Any = "object") -> None:
        self.shape = shape
        self.dtype = dtype
        self.raw: Any = None

    def __setstate__(self, state: Any) -> None:
        _, self.shape, self.dtype, _, self.raw = state


class FakeDType:
    def __init__(self, fmt: str, align: bool = False, copy: bool = False) -> None:
        self.fmt = fmt
        self.state: Any = None

    def __setstate__(self, state: Any) -> None:
        self.state = state


def reconstruct(subtype: Any, shape: tuple[int, ...], dtype: Any) -> FakeNDArray:
    return FakeNDArray(shape, dtype)


_CLASS_CACHE: dict[str, type] = {}


class CustomUnpickler(pickle.Unpickler):
    def find_class(self, module: str, name: str) -> Any:
        if module == "builtins" and name == "slice":
            return slice
        if name == "dtype":
            return FakeDType
        if name == "_reconstruct":
            return reconstruct
        if name == "ndarray":
            return FakeNDArray
        key = f"{module}.{name}"
        if key not in _CLASS_CACHE:
            _CLASS_CACHE[key] = type(f"Fake_{name}", (FakeBase,), {"_fqn": key})
        return _CLASS_CACHE[key]


def decode_ndarray_values(arr: FakeNDArray) -> list[Any]:
    shape = arr.shape
    fmt = arr.dtype.fmt
    raw = arr.raw
    if isinstance(raw, list):
        if len(shape) == 2:
            r, c = shape
            return [raw[i * c : (i + 1) * c] for i in range(r)]
        return raw
    if fmt == "i8":
        vals = list(struct.unpack(f"<{len(raw) // 8}q", raw))
    elif fmt == "f8":
        vals = list(struct.unpack(f"<{len(raw) // 8}d", raw))
    elif fmt == "M8":
        vals = list(struct.unpack(f"<{len(raw) // 8}q", raw))
    elif fmt == "b1":
        vals = list(struct.unpack(f"<{len(raw)}?", raw))
    else:
        raise ValueError(f"Unsupported dtype format: {fmt}")
    if len(shape) == 2:
        r, c = shape
        return [vals[i * c : (i + 1) * c] for i in range(r)]
    return vals


def unpack_dataframe(path: Path) -> tuple[list[str], int, dict[str, list[Any]]]:
    with open(path, "rb") as f:
        obj = CustomUnpickler(f).load()
    blocks, axes = obj.state["_mgr"].args
    cols = list(axes[0].args[1]["data"].raw)
    nrows = int(axes[1].args[1]["stop"])
    data: dict[str, list[Any]] = {}
    epoch = datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc)

    for block in blocks:
        vals, slc, _ = block.args
        col_indices = (
            list(range(*slc.indices(len(cols))))
            if isinstance(slc, slice)
            else decode_ndarray_values(slc)
        )
        if isinstance(vals, FakeNDArray):
            rows = decode_ndarray_values(vals)
            for idx, ci in enumerate(col_indices):
                data[cols[ci]] = rows[idx]
        elif vals._fqn.endswith("__pyx_unpickle_NDArrayBacked"):
            ns_list = decode_ndarray_values(vals.state[1])[0]
            data[cols[col_indices[0]]] = [
                None
                if ns == -9223372036854775808
                else (epoch + datetime.timedelta(microseconds=ns // 1000)).strftime("%Y-%m-%d")
                for ns in ns_list
            ]
        elif vals._fqn.endswith(("FloatingArray", "IntegerArray")):
            arr = decode_ndarray_values(vals.state["_data"])
            mask = decode_ndarray_values(vals.state["_mask"])
            data[cols[col_indices[0]]] = [None if m else v for v, m in zip(arr, mask)]
        else:
            raise ValueError(f"Unknown block container: {vals._fqn}")

    return cols, nrows, data


def clean_val(v: Any) -> Any:
    if v is None:
        return None
    if isinstance(v, float):
        if math.isnan(v) or math.isinf(v):
            return None
        return round(v, 6)
    if isinstance(v, str):
        s = v.strip()
        if not s or s.lower() == "nan":
            return None
        return s
    return v


def clean_phone(v: Any) -> str | None:
    if v is None:
        return None
    if isinstance(v, float):
        if math.isnan(v):
            return None
        v = int(v)
    s = str(v).strip()
    if s.endswith(".0"):
        s = s[:-2]
    digits = re.sub(r"\D", "", s)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) < 7 or set(digits) == {"0"}:
        return None
    return digits


def normalize_blood_group(raw: str | None) -> str | None:
    if not raw:
        return None
    s = raw.lower().strip()
    s = (
        s.replace("(negative", "-")
        .replace("(positive", "+")
        .replace("ve", "")
        .replace("positive", "+")
        .replace("positiv", "+")
        .replace("negative", "-")
        .replace("negativ", "-")
    )
    s = re.sub(r"\s+", "", s)
    s = s.replace("0", "o")
    if s in {"a+", "a-", "b+", "b-", "ab+", "ab-", "o+", "o-"}:
        return s.upper()
    if s == "aab+":
        return "AB+"
    # Ambiguous Rh-less values ("a", "o") are left null so blood compatibility lookups remain strict.
    return None


def normalize_ssc_board(raw: str | None) -> str | None:
    if not raw:
        return None
    s = re.sub(r"[^a-z]+", " ", raw.lower()).strip()
    if not s:
        return None
    if "cbse" in s or "central" in s:
        return "CBSE"
    if "icse" in s:
        return "ICSE"
    state_hints = ("state", "andhra", "andra", "scert", "bseap", "ssc", "ap", "satte")
    if any(tok == s or tok in s.split() or tok in s for tok in state_hints):
        return "State Board"
    return None


def classify_school_group(raw: str | None) -> str | None:
    if not raw:
        return None
    u = re.sub(r"[.\-]+", " ", raw.upper()).strip()
    u = re.sub(r"\s+", " ", u)
    if "MODEL" in u:
        return "AP Model School"
    if "CHAITANYA" in u:
        return "Sri Chaitanya"
    if "NARAYANA" in u:
        return "Narayana"
    if "BHASHYAM" in u:
        return "Bhashyam"
    if any(k in u for k in ("ZPH", "Z P H", "Z P HIGH", "ZP HIGH", "ZPP HIGH", "GOVT", "MUNICIPAL", "MPL HIGH")):
        return "ZPHS / Govt"
    if any(k in u for k in ("APSW", "APTW", "APRS", "KGBV", "GURUKUL", "SOCIAL WELFARE", "RESIDENTIAL")):
        return "Residential / Welfare"
    return "Other Schools"


def extract_pin_code(formatted_addr: str | None, raw_addr: str | None) -> str | None:
    text = f"{formatted_addr or ''} {raw_addr or ''}"
    matches = re.findall(r"\b(5\d{5})\b", text)
    return matches[-1] if matches else None


def compute_flames_key(name1: str, name2: str) -> str:
    c1 = [0] * 26
    c2 = [0] * 26
    for ch in name1.lower():
        o = ord(ch) - 97
        if 0 <= o < 26:
            c1[o] += 1
    for ch in name2.lower():
        o = ord(ch) - 97
        if 0 <= o < 26:
            c2[o] += 1
    diff = sum(abs(a - b) for a, b in zip(c1, c2))
    num = diff - 1
    arr = ["f", "l", "a", "m", "e", "s"]
    idx = 0
    while len(arr) > 1:
        idx = (idx + num) % len(arr)
        arr.pop(idx)
    return arr[0]


def decode_vec(v: Any) -> list[float] | None:
    if isinstance(v, FakeNDArray):
        return decode_ndarray_values(v)
    return None


def euclid_dist(a: list[float], b: list[float]) -> float:
    return math.sqrt(sum((x - y) * (x - y) for x, y in zip(a, b)))


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    _, nrows, df = unpack_dataframe(ROOT / "data.pkl")
    _, cnrows, fb = unpack_dataframe(ROOT / "famousbros.pkl")

    students: list[dict[str, Any]] = []
    student_encs: list[tuple[int, str, str, list[float]]] = []

    for i in range(nrows):
        raw_bg = clean_val(df["BLOOD GROUP"][i])
        lat = clean_val(df["Latitude"][i])
        lng = clean_val(df["Longitude"][i])
        if lat == 0.0 and lng == 0.0:
            lat, lng = None, None

        gpa_keys = [
            ("p1s1", "p1sem1"),
            ("p1s2", "p1sem2"),
            ("p2s1", "p2sem1"),
            ("p2s2", "p2sem2"),
            ("e1s1", "e1sem1"),
            ("e1s2", "e1sem2"),
            ("e2s1", "e2sem1"),
            ("e2s2", "e2sem2"),
            ("e3s1", "e3sem1"),
            ("e3s2", "e3sem2"),
            ("e4s1", "e4sem1"),
        ]
        gpas = {}
        for out_k, col_k in gpa_keys:
            val = clean_val(df[col_k][i])
            if val is not None:
                gpas[out_k] = round(float(val), 2)

        sid = clean_val(df["ID"][i])
        gender = clean_val(df["GENDER"][i])
        raw_school = clean_val(df["SCHOOL"][i])
        raw_ssc_board = clean_val(df["SSC BOARD"][i])
        raw_addr = clean_val(df["ADDRESS"][i])
        fmt_addr = clean_val(df["Formatted address"][i])
        cgpa_val = round(float(clean_val(df["CGPA"][i])), 2) if clean_val(df["CGPA"][i]) is not None else None
        record = {
            "id": sid,
            "name": clean_val(df["NAME"][i]),
            "gender": gender,
            "dob": clean_val(df["DOB"][i]),
            "branch": clean_val(df["BRANCH"][i]),
            "branchFull": clean_val(df["branch"][i]),
            "pucBranch": clean_val(df["pucbranch"][i]),
            "classP1": clean_val(df["Class(p1)"][i]),
            "classP2": clean_val(df["Class(p2)"][i]),
            "caste": clean_val(df["CASTE"][i]),
            "bloodGroup": raw_bg,
            "bloodGroupClean": normalize_blood_group(raw_bg),
            "father": clean_val(df["FATHER"][i]),
            "mother": clean_val(df["MOTHER"][i]),
            "phone": clean_phone(df["PHONE"][i]),
            "phone2": clean_phone(df["PHONE2"][i]),
            "parentPhone": clean_phone(df["Parent"][i]),
            "mandal": clean_val(df["MANDAL"][i]),
            "district": clean_val(df["DISTRICT"][i]),
            "school": raw_school,
            "schoolGroup": classify_school_group(raw_school),
            "ssc": str(df["SSC"][i]) if clean_val(df["SSC"][i]) is not None else None,
            "sscBoard": raw_ssc_board,
            "sscBoardClean": normalize_ssc_board(raw_ssc_board),
            "cetHtNo": str(df["CET HT NO."][i]) if clean_val(df["CET HT NO."][i]) is not None else None,
            "address": raw_addr,
            "formattedAddress": fmt_addr,
            "pinCode": extract_pin_code(fmt_addr, raw_addr),
            "lat": lat,
            "lng": lng,
            "cgpa": cgpa_val,
            "rank": int(df["RANK"][i]) if clean_val(df["RANK"][i]) is not None else None,
            "overallRank": None,
            "gpas": gpas,
            "flames": {"f": 0, "l": 0, "a": 0, "m": 0, "e": 0, "s": 0},
        }
        students.append(record)

        enc = decode_vec(df["enc"][i])
        if enc is not None and len(enc) == 128:
            student_encs.append((i, sid, gender, enc))

    # Assign exact overall CGPA rank across all ranked students
    ranked_indices = sorted(
        [idx for idx, s in enumerate(students) if s["cgpa"] is not None],
        key=lambda idx: (-students[idx]["cgpa"], students[idx]["id"]),
    )
    prev_cgpa = None
    prev_rank = 0
    for pos, idx in enumerate(ranked_indices, start=1):
        c = students[idx]["cgpa"]
        if c != prev_cgpa:
            prev_rank = pos
            prev_cgpa = c
        students[idx]["overallRank"] = prev_rank

    # Recompute exact opposite-gender FLAMES counts so totals stay consistent (577 M <-> 505 F)
    letter_vecs = []
    for s in students:
        c = [0] * 26
        for ch in s["name"].lower():
            o = ord(ch) - 97
            if 0 <= o < 26:
                c[o] += 1
        letter_vecs.append(c)

    males = [idx for idx, s in enumerate(students) if s["gender"] == "MALE"]
    females = [idx for idx, s in enumerate(students) if s["gender"] == "FEMALE"]
    flames_ring = ("f", "l", "a", "m", "e", "s")
    for mi in males:
        cm = letter_vecs[mi]
        fm = students[mi]["flames"]
        for fi in females:
            cf = letter_vecs[fi]
            diff = sum(abs(cm[k] - cf[k]) for k in range(26))
            num = diff - 1
            arr = [0, 1, 2, 3, 4, 5]
            pos = 0
            while len(arr) > 1:
                pos = (pos + num) % len(arr)
                arr.pop(pos)
            key = flames_ring[arr[0]]
            fm[key] += 1
            students[fi]["flames"][key] += 1

    celebs: list[tuple[int, str, list[float]]] = []
    for i in range(cnrows):
        name = clean_val(fb["NAME"][i])
        enc = decode_vec(fb["ENCODINGS"][i])
        if name and enc is not None and len(enc) == 128:
            celebs.append((i, name, enc))

    # Compute exact top dlib matches (students <-> celebs & students <-> peers)
    matches: dict[str, Any] = {}
    for _, sid, gender, vec in student_encs:
        celeb_dists = []
        for cidx, _, cvec in celebs:
            d = euclid_dist(vec, cvec)
            celeb_dists.append((d, cidx))
        celeb_dists.sort(key=lambda x: x[0])

        peer_dists = []
        opp_dists = []
        for _, osid, ogender, ovec in student_encs:
            if osid == sid:
                continue
            d = euclid_dist(vec, ovec)
            peer_dists.append((d, osid))
            if ogender != gender:
                opp_dists.append((d, osid))
        peer_dists.sort(key=lambda x: x[0])
        opp_dists.sort(key=lambda x: x[0])

        matches[sid] = {
            "celebs": [[cidx, round(d, 4)] for d, cidx in celeb_dists[:6]],
            "peers": [[osid, round(d, 4)] for d, osid in peer_dists[:6]],
            "opp": [[osid, round(d, 4)] for d, osid in opp_dists[:4]],
        }

    # Quantize 128-d vectors to Int8 for instant arbitrary pair/reverse lookup
    max_abs = max(
        max(abs(v) for _, _, _, vec in student_encs for v in vec),
        max(abs(v) for _, _, vec in celebs for v in vec),
    )
    scale = 127.0 / max_abs

    def quantize_b64(vecs: list[list[float]]) -> str:
        buf = bytearray()
        for vec in vecs:
            for v in vec:
                q = max(-127, min(127, int(round(v * scale))))
                buf.extend(struct.pack("<b", q))
        return base64.b64encode(bytes(buf)).decode("ascii")

    enc_index = {
        "scale": round(scale, 6),
        "dim": 128,
        "studentIds": [sid for _, sid, _, _ in student_encs],
        "studentVectorsB64": quantize_b64([vec for _, _, _, vec in student_encs]),
        "celebNames": [name for _, name, _ in celebs],
        "celebVectorsB64": quantize_b64([vec for _, _, vec in celebs]),
    }

    students_path = OUT_DIR / "students.json"
    twins_path = OUT_DIR / "twins.json"
    enc_path = OUT_DIR / "encodings.json"

    students_path.write_text(json.dumps(students, separators=(",", ":")), encoding="utf-8")
    twins_path.write_text(
        json.dumps(
            {"celebrities": [name for _, name, _ in celebs], "matches": matches},
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    enc_path.write_text(json.dumps(enc_index, separators=(",", ":")), encoding="utf-8")

    print(f"Exported {len(students)} students -> {students_path} ({students_path.stat().st_size:,} bytes)")
    print(f"Exported {len(matches)} student twin maps & {len(celebs)} celebs -> {twins_path} ({twins_path.stat().st_size:,} bytes)")
    print(f"Exported quantized 128-d index (max_abs={max_abs:.4f}) -> {enc_path} ({enc_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
