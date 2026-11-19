// The engineer's sketch library (docs/terreni-toke/sketches.js) as a
// module: sketch(id) gives the SVG string of a phase ("F3") or sub-step
// ("F3.1"), SKICAT is the registry, SK the palette. <Sketch id="F3" />
// renders one (Sketch.tsx). The roof sketches (docs/terreni-kulm) live in
// their own registry and are found by template + id:
// <Sketch template="kulm-v1" id="F2.1" />.
export { SK, SKETCH_IDS, SKICAT, sketch } from './sketches';
export { SKETCH_IDS_KULM, SKICAT_KULM, sketchKulm } from './sketches-kulm';
export { Sketch, sketchFor, SketchTemplateContext } from './Sketch';
