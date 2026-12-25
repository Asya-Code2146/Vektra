export type CreativeField =
  | 'graphic'
  | 'illustrator'
  | 'comic'
  | 'architect'
  | 'interior'
  | 'game_asset'
  | 'fashion';

export type ToolType =
  | 'brush'
  | 'pen'
  | 'eraser'
  | 'line'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'fill'
  | 'text'
  | 'eyedropper'
  | 'pan';

export type InputMethod = 'mouse' | 'stylus' | 'touch' | 'hand_cam' | 'paper_scan';

export type GridOverlayMode =
  | 'none'
  | 'rule_thirds'
  | 'comic_4panel'
  | 'comic_6panel'
  | 'perspective_1pt'
  | 'perspective_2pt'
  | 'perspective_3pt'
  | 'interior_plan'
  | 'pixel_32'
  | 'fashion_croquis';

export type MeshBuildMode = 'extrude' | 'relief' | 'architecture' | 'voxel';

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  t?: number;
}

export interface StudioLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  locked: boolean;
}

export interface FieldDefinition {
  id: CreativeField;
  label: string;
  shortLabel: string;
  tagline: string;
  accentHex: string;
  defaultTool: ToolType;
  defaultOverlay: GridOverlayMode;
  defaultMeshMode: MeshBuildMode;
  recommendedTools: ToolType[];
  quickPresets: {
    id: string;
    label: string;
    action: string;
  }[];
  palette: string[];
}

export interface ProjectRecord {
  id: string;
  user_id: string;
  title: string;
  active_field: CreativeField;
  canvas_width: number;
  canvas_height: number;
  thumbnail_url: string | null;
  scene_url: string | null;
  model_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectRevision {
  id: string;
  project_id: string;
  field: CreativeField;
  snapshot_url: string | null;
  note: string | null;
  created_at: string;
}

export interface ScenePayload {
  version: 1;
  activeField: CreativeField;
  width: number;
  height: number;
  backgroundColor: string;
  layers: {
    id: string;
    name: string;
    visible: boolean;
    opacity: number;
    locked: boolean;
    dataUrl: string;
  }[];
}
