interface TrainToyMeta {
  toy_id?: string | number;
}

export interface TrainToySdk {
  getContainerState?(): Promise<TrainToyContainerState>;
  onContainerChange?(listener: (state: TrainToyContainerState) => void): (() => void) | void;
  setContainerMode?(mode: { orientation?: 'auto' | 'portrait' | 'landscape'; immersive?: boolean }): Promise<unknown>;
  getCloudStorage?(keys?: string[]): Promise<Record<string, string>>;
  setCloudStorage?(items: Record<string, string>): Promise<unknown>;
  removeCloudStorage?(keys: string[]): Promise<unknown>;
}

export interface TrainToySafeArea {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface TrainToyContainerState {
  deviceType?: string;
  orientation?: 'portrait' | 'landscape';
  immersive?: boolean;
  viewport?: { width?: number; height?: number };
  safeArea?: TrainToySafeArea;
}

declare global {
  interface Window {
    toy?: TrainToySdk;
    __TOY_META__?: TrainToyMeta;
    __TOY_TEST__?: boolean;
  }
}

export {};
