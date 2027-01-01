# Keep a moving point in the center

In the [two-camera example](../examples/tracking.mjs), the ball covers four meters in one second. The shot takes two. Pause at one second to compare the crosshairs, then watch the return trip as both cameras rotate and zoom.

Use `camera.target:'ball'` to pan between the transformed bounding-box centers at two poses. Use `camera.track:'ball'` on **both** poses to aim at the ball’s current object origin throughout the move. For an asymmetric mesh the origin and bounds center can differ even at a stop.

```js
const shot=(x,yaw,fov)=>[
  view3d('v',200,160,1200,600,{
    camera:{track:'ball',distance:6,pitch:0,yaw,fov},interactive:true,
    objects:[sphere3d('ball',[x,0,0],.3,{color:'$accent2'})]
  }),
  circle('dot',0,0,5,{pin:{view:'v',point:'ball'},fill:'$ink'})
];
const steps=[
  {nodes:shot(-2,0,60)},
  {nodes:shot(2,50,42),duration:2000,ease:'linear',
    timeline:{tracks:[{target:'v',channel:'objects',objects:['ball'],to:1000}]},
    expect:[{target:'v',object:'ball',at:[.17,.5,.79,1],equals:[800,460],tolerance:.5}]}
];
```

To reproduce the drift, change `track` to `target` and keep yaw at 0° and field of view at 60° for both shots. At one second the ball has reached x = 2 while the camera is looking at x = 0. The projected center lands 173.21 stage units to the right of the crosshairs. The position check at `.5` will fail.

The `objects` and `morph` tracks establish the point at the sampled time. The `camera` track still directs yaw, pitch, roll, distance and field of view. A hold on that track freezes those settings while the aim follows the point. Use an explicit distance and check framing along the orbit. Leave out `target` and `fit` on a tracked camera and its keyframes. Set `track` on the pose. Its keyframes inherit the same point.

Changing the tracked point, adding tracking or releasing it blends the two aims along the camera path. Repeat the same point across any intermediate beats that need to stay centered. For a fixed world point use `target:[x,y,z]`.

## Choose a point

The same object references work in `camera.track`, `pin.point` and `project3d(panel,point)`.

| Point | What moves it |
| --- | --- |
| `'ball'` | The object’s current position. |
| `{object:'ball',local:[0,1,0]}` | The local top of a unit sphere, scaled by its radius, rotated, then translated. This point stays fixed in the object’s coordinate system as its vertices deform. |
| `{object:'sheet',triangle:1,weights:[.2,.3,.5]}` | The weighted sum of the three current vertices of triangle 1, followed by the object transform. |

Triangle numbers start at zero and follow the index buffer. A quad `[A,B,C,D]` produces triangles `ABC`, then `ACD`. Give three nonnegative weights in that order summing to one. For example, `[0,.5,.5]` on the first triangle follows the midpoint of edge BC. The player projects the point **after** combining the 3D vertices, so perspective and drag orbit still apply.

A triangle must retain its identity across an animated move, including when a pin fades in or out. Use unchanged geometry or [indexed deformation](science.md#project-and-deform) with `morph:true` and matching indices. A mesh swap, radial remesh or field blend cannot carry an original triangle through the transition. Release the pin in a prior pose or track a fixed local coordinate when the object frame is the intended reference.

`project3d` gives the authored pose in stage units before the outer 2D camera. A live pin updates on every sample, drag and reset. The overlay ignores occlusion. An offset moves the label in stage units after projection.
