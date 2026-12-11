import type { RegionId } from '../../ids';
import type { RegionDef } from '../../world/region';
import { BAI_DA_CHI_PHUONG } from './bai-da-chi-phuong';
import { LOI_RE } from './loi-re';
import { TRAM_GIAO_GIOI } from './tram-giao-gioi';

export const REGIONS: Record<RegionId, RegionDef> = {
  [TRAM_GIAO_GIOI.id]: TRAM_GIAO_GIOI,
  [LOI_RE.id]: LOI_RE,
  [BAI_DA_CHI_PHUONG.id]: BAI_DA_CHI_PHUONG,
};
