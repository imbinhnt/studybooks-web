const API_BASE =
  typeof window === 'undefined'
    ? process.env.INTERNAL_API_BASE_URL ?? 'http://localhost:8081/api/v1'
    : '/api/v1';

export { API_BASE };

export interface Course {
  code: string;
  name: string;
  slug: string;
  credits: number;
  typicalSemester: number | null;
  courseType: string | null;
  bookCount: number;
  listingCount: number;
}

export interface FacultySummary {
  code: string;
  name: string;
  slug: string;
  universityCode: string;
  universityName: string;
  courseCount: number;
  listingCount: number;
}

export interface Stats {
  universities: number;
  faculties: number;
  courses: number;
  books: number;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  const body = await res.json();
  return body.data as T;
}

export function fetchFacultySummaries(): Promise<FacultySummary[]> {
  return getJson<FacultySummary[]>('/faculties/summary');
}

export function fetchFacultyCourses(code: string): Promise<Course[]> {
  return getJson<Course[]>(`/faculties/${code}/courses`);
}

export function fetchStats(): Promise<Stats> {
  return getJson<Stats>('/stats');
}

export interface FacultyView {
  code: string;
  name: string;
  slug: string;
  universityCode: string;
  universityName: string;
  courses: Course[];
}

export function fetchFaculties(): Promise<FacultyView[]> {
  return getJson<FacultyView[]>('/faculties');
}
