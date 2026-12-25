import { createClient, isSupabaseConfigured } from './client';
import type { CreativeField, ProjectRecord, ScenePayload } from '@/types/studio';

const BUCKET = 'vektra-assets';

export async function uploadProjectAsset(
  userId: string,
  projectId: string,
  fileName: string,
  blob: Blob,
  contentType: string
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();
  const path = `${userId}/${projectId}/${fileName}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType,
    upsert: true,
  });

  if (error) return null;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return `${data.publicUrl}?t=${Date.now()}`;
}

export async function saveProjectToCloud(params: {
  userId: string;
  projectId: string;
  title: string;
  activeField: CreativeField;
  canvasWidth: number;
  canvasHeight: number;
  scene: ScenePayload;
  thumbnailBlob: Blob;
}): Promise<ProjectRecord | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();

  const sceneBlob = new Blob([JSON.stringify(params.scene)], {
    type: 'application/json',
  });

  const [thumbUrl, sceneUrl] = await Promise.all([
    uploadProjectAsset(
      params.userId,
      params.projectId,
      'thumbnail.png',
      params.thumbnailBlob,
      'image/png'
    ),
    uploadProjectAsset(
      params.userId,
      params.projectId,
      'scene.json',
      sceneBlob,
      'application/json'
    ),
  ]);

  const { data, error } = await supabase
    .from('projects')
    .upsert(
      {
        id: params.projectId,
        user_id: params.userId,
        title: params.title,
        active_field: params.activeField,
        canvas_width: params.canvasWidth,
        canvas_height: params.canvasHeight,
        thumbnail_url: thumbUrl,
        scene_url: sceneUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select()
    .single();

  if (error) return null;
  return data as ProjectRecord;
}

export async function fetchUserProjects(userId: string): Promise<ProjectRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error || !data) return [];
  return data as ProjectRecord[];
}

export async function loadSceneFromUrl(sceneUrl: string): Promise<ScenePayload | null> {
  try {
    const res = await fetch(sceneUrl, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as ScenePayload;
  } catch {
    return null;
  }
}
