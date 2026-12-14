export type FilmMode = "bw" | "color";

export type RouteId =
  | "home"
  | "directory"
  | "birthdays"
  | "insights"
  | "play"
  | "chat";

export type FlameKey = "f" | "l" | "a" | "m" | "e" | "s";

export interface StudentGpas {
  p1s1?: number;
  p1s2?: number;
  p2s1?: number;
  p2s2?: number;
  e1s1?: number;
  e1s2?: number;
  e2s1?: number;
  e2s2?: number;
  e3s1?: number;
  e3s2?: number;
  e4s1?: number;
}

export interface StudentFlamesCounts {
  f: number;
  l: number;
  a: number;
  m: number;
  e: number;
  s: number;
}

export interface Student {
  id: string;
  name: string;
  gender: "MALE" | "FEMALE";
  dob: string | null;
  branch: string | null;
  branchFull: string | null;
  pucBranch: string | null;
  classP1: string | null;
  classP2: string | null;
  caste: string | null;
  bloodGroup: string | null;
  bloodGroupClean: string | null;
  father: string | null;
  mother: string | null;
  phone: string | null;
  phone2: string | null;
  parentPhone: string | null;
  mandal: string | null;
  district: string | null;
  school: string | null;
  schoolGroup: string | null;
  ssc: string | null;
  sscBoard: string | null;
  sscBoardClean: string | null;
  cetHtNo: string | null;
  address: string | null;
  formattedAddress: string | null;
  pinCode: string | null;
  lat: number | null;
  lng: number | null;
  cgpa: number | null;
  rank: number | null;
  overallRank: number | null;
  gpas: StudentGpas;
  flames: StudentFlamesCounts;
}

export interface StudentTwinEntry {
  celebs: [number, number][]; // [celebIndex, distance]
  peers: [string, number][];  // [studentId, distance]
  opp: [string, number][];    // [studentId, distance]
}

export interface TwinsData {
  celebrities: string[];
  matches: Record<string, StudentTwinEntry>;
}

export interface EncodingIndex {
  scale: number;
  dim: number;
  studentIds: string[];
  studentVectorsB64: string;
  celebNames: string[];
  celebVectorsB64: string;
}

export interface FlameResult {
  key: FlameKey;
  index: number;
  label: string;
  remainingCount: number;
  sharedLetters: { char: string; count: number }[];
  steps: { letter: string; remaining: string[]; eliminated: string }[];
}
