/** The atlas's three books: ground parks, roofs, and the equipment pages. */
export type AtlasSection = 'toke' | 'kulm' | 'pajisje';

/** One figure of a sheet, cropped from the PDF. */
export interface AtlasFigure {
  /** 1 = the main drawing; 2 and 3 = the smaller views under it. */
  n: number;
  /** The PDF's label: "STUDIM TEKNIK", "PAMJA E FAZËS", "DETAJ"… */
  caption: string;
  w: number;
  h: number;
  /** The drawing's paper colour, to fill the box around it. */
  bg: string;
}

/** One page of the atlas: a phase ("F3") or a step ("F3.1", "F1.H3"). */
export interface AtlasSheet {
  page: number;
  title: string;
  figs: AtlasFigure[];
}
