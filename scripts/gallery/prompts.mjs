// Edited starting prompts, independent of the generated talks. Reference URLs
// are public inputs a reader can give to an agent along with the prompt.
export const prompts = {
  'jazz-modes': 'Use HTManimL to explain modal interchange in jazz. Keep a three-octave piano on screen and let me hear the notes as the keys move. Follow A♭ through a ii–V–I, then show how the same note can be the root of a borrowed chord.',
  'wave-field': 'Build a rotatable wave in HTManimL from 50,000 points. Lay 2,000 arrows along its surface and show how they tilt as the wave changes. Then hold the camera still and slide the entire view across the stage.',
  'gaussian-splatting': 'Turn this article into an HTManimL talk on 3D Gaussian splatting. Start with a jellyfish, zoom in on one splat and follow it all the way to a pixel. Show why depth order matters.',
  'fourier-drawing': 'Draw a hummingbird with Fourier series in HTManimL. As you add rotating vectors, zoom in on the tail. Can the whole drawing get better while the tip gets worse?',
  rainbow: 'Use HTManimL to explain why a rainbow appears at 42°. Move a ray across a raindrop and plot its return angle as it moves. Show how the turning point becomes a bright arc in the sky.',
  'quad-remesh': 'Turn this article into an HTManimL walkthrough of quad remeshing. Follow a cross over a curved surface, show where rounding breaks a loop, then trace the fix through the mixed-integer solve to a single extracted quad.',
  'flow-matching': 'Explain flow matching in HTManimL using this article. For a shift from N(0,1) to N(1,1), a training pair goes from 2 to 1. Why does sampling from 2 take us to 3? Animate both paths.',
  'fusion-story': 'Adapt slides 9–16 of this talk into an HTManimL animation. Follow one activation through three GPU kernels. Fuse them and show exactly which trips to memory disappear.',
  'bf16-triton': 'Use HTManimL to animate the BF16 codec in slides 25–30 of this talk. Pack eight values, follow two escape codes through the Triton decoder and show how blocks decode in parallel.',
  'flash-attention': 'Explain FlashAttention in HTManimL by following one row through two tiles. Pause when the second tile raises the maximum. Show how the earlier weights change and which memory transfers disappear.',
  gwn: 'Turn this article into an HTManimL explanation of generalized winding numbers. Track the angle around a square, then move a point through the missing face of a cube. When does the inside test become ambiguous?',
  fractions: 'Animate A/d + B/d in HTManimL. On one click, bring the two numerators together and show why the denominator stays the same.',
  tracking: 'Use HTManimL to compare two cameras following a ball that stops halfway through the shot. Give one camera fixed keyframes and let the other track the ball. Add crosshairs to reveal the drift.',
  tangency: 'Why is a tangent perpendicular to the radius? Use HTManimL to move a point along a growing semicircle. Then fix the radius and connect the derivative of the circle equation to the right angle.',
  descent: 'Show why gradient descent can zigzag and still converge. Use HTManimL to compare two step sizes from the same point on a narrow 3D bowl. Let me orbit the surface.',
  morph: 'Use HTManimL to morph two meshes with different vertex counts. Then turn a sphere into a torus. Pause as the hole opens and explain why the first approach breaks down.',
  conics: 'Use HTManimL to solve question 29 from the geometry section of the 2027 Korean CSAT. Keep one diagram throughout. A lies in the first quadrant on y² = 4px (p > 0), with focus F. B is its projection onto the directrix. The hyperbola with foci A and B passes through F. Its vertex nearer B is C. If 8BC = BF, AF < 2p and F is 15 units from the positive-slope asymptote, find the perimeter of triangle ABF.',
  dolly: 'Demonstrate a dolly zoom in HTManimL. Keep a ring the same size as the camera moves back. Let me pause halfway to see what happened to the doorway behind it.',
  spatial: 'Why can attention cost more at the same voxel resolution? Use HTManimL to unfold their active cells into tokens and follow one cell into the attention matrix.',
  'kernel-fusion': 'Use HTManimL to show why a fused kernel can still read its input twice. Follow one value through RMS normalization and count the bytes transferred before and after fusion.'
};

const blog='https://hwan-h-heo.github.io/blogs/posts/';
const talk='https://hwanhuh.github.io/HTManimL/showcase/faster-inference-fewer-bytes.html';
export const references={
  conics:'https://cdn2.kice.re.kr/27dae-suneung/27DaeSuneung_2.pdf#page=20',
  'gaussian-splatting':blog+'a-comprehensive-analysis-of-gaussian-splatting-rasterization/',
  'quad-remesh':blog+'quad-remesh/',
  'flow-matching':blog+'from-flow-matching-to-optimal-transport-a-physics-based-view-of-generative-models/',
  gwn:blog+'generalized-winding-number/',
  'fusion-story':talk,
  'bf16-triton':talk
};
