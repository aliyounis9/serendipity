// Mirrors MeRead and ProfileUpdate in backend/app/schemas.py.

// MeRead: the signed-in user's own profile.
export type Me = {
  id: string;
  email: string | null;
  display_name: string;
  bio: string | null;
  languages: string[]; // codes from src/profiles/languages.ts
};

// ProfileUpdate: what PUT /me accepts.
export type ProfileUpdate = {
  display_name: string;
  bio: string | null;
  languages: string[];
};
