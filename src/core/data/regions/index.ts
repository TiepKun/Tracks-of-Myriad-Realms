import type { RegionId } from '../../ids';
import type { RegionDef } from '../../world/region';
import { LOI_RE } from './loi-re';
import { TRAM_GIAO_GIOI } from './tram-giao-gioi';

export const REGIONS: Record<RegionId, RegionDef> = {
  [TRAM_GIAO_GIOI.id]: TRAM_GIAO_GIOI,
  [LOI_RE.id]: LOI_RE,
};
