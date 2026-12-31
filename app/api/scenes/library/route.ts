import { json, route } from '@/lib/auth';
import { getLibrary } from '@/lib/scene-library';

/** A large library is read folder by folder. */
export const maxDuration = 60;

/** The list of scenes in the library. */
export const GET = route(async () => json(await getLibrary()));
