# H3 Visualiser 2.0

<img src="images/screenshot.png" width="49%" alt="The graph and limit set of a group, from outside"> <img src="images/inside.png" width="49%" alt="The same group, from inside its quotient space">

https://ariymarkowitz.github.io/H3-Visualiser/

This is a web-based visualiser of 2-generated subgroups of [$SL_2(\mathbb{C})$](https://en.wikipedia.org/wiki/Special_linear_group) in [hyperbolic 3-space](https://en.wikipedia.org/wiki/Hyperbolic_space). Now with more features than ever!

This app requires a browser with WebGPU support (unfortunately that means no Firefox on Android).

## About

Like rotations and translations in Euclidean space, hyperbolic space has its own set of actions that move points around while preserving distances. In three dimensions, these actions ([isometries](https://en.wikipedia.org/wiki/Isometry)) can be represented by 2x2 complex matrices.

This visualiser is for looking at a group of isometries [generated](https://en.wikipedia.org/wiki/Generating_set_of_a_group) by a pair of matrices. It shows vertex [orbits](https://en.wikipedia.org/wiki/Group_action#Orbits_and_stabilizers), edge loops, the [fundamental domain](https://en.wikipedia.org/wiki/Fundamental_domain), and other properties, as well as showing the inside of the quotient space.

### Orbit map

One way to visualise any group of isometries is through an *orbit map*. This is a graph mapped to hyperbolic space, where the vertices are the points in the orbit of a chosen point $x$ (the 'origin'), and edges join $gx$ to $gsx$, where $s$ is a generator. This is a map of the *[Cayley graph](https://en.wikipedia.org/wiki/Cayley_graph)*. A path in this graph corresponds to a [word](https://en.wikipedia.org/wiki/Word_%28group_theory%29) in the generating set. In this program, we include the inverse of the provided generators in the Cayley graph.

### Limit set

As you apply the generators to points in sequence, they often tend towards a point on the boundary at infinity (in usual hyperbolic distance the boundary is 'infinitely far away', but we can still tend towards it topologically, or by looking at where the points go in a model such as the [Poincaré ball](https://en.wikipedia.org/wiki/Poincar%C3%A9_disk_model)). The set of limit points of the orbit of a given point in the space (for a discrete group, it doesn't matter which point you choose) is the *[limit set](https://en.wikipedia.org/wiki/Kleinian_group#Definitions)*. For some groups this set looks like a [Cantor set](https://en.wikipedia.org/wiki/Cantor_set); for others, it might look like a continuous curve, or fill the entire boundary.

### Dirichlet domain

The *[Dirichlet domain](https://en.wikipedia.org/wiki/Dirichlet_domain)* of a [discrete group](https://en.wikipedia.org/wiki/Discrete_group) is the set consisting of every point that is closer to the origin than any other point in its orbit. This is a solid consisting of flat faces, and possibly components of the boundary at infinity, and *[cusps](https://en.wikipedia.org/wiki/Cusp_neighborhood)* where faces meet 'at infinity'.

The Dirichlet domain of a group $G$ tiles the hyperbolic space, in which each tile is a translate by a unique element of $G$. The tiling is given by side pairings, which are also isometries that together generate $G$. Conversely, by the Poincaré Polyhedron Theorem, if you start with a polyhedron and side pairings that match up properly, then the side pairings give you a discrete group. This is how the app checks its result.

For this reason, if you want to understand the structure of a discrete group, you get pretty much everything you could want through its Dirichlet domain.

### Quotient space

If you take the quotient of hyperbolic space by a discrete group $G$, you get the [quotient space](https://en.wikipedia.org/wiki/Quotient_space_%28topology%29) of $G$. This space corresponds to the closure of the Dirichlet domain where we identify the sides that pair together, so that you can 'wrap around' the space. This space is an *[orbifold](https://en.wikipedia.org/wiki/Orbifold)*: it can contain tubes that open out to infinity, cusps that contract to a point at infinity, and *cone axes*, lines around which a rotation of a fraction of a circle will bring you back to where you started.

## How to use the visualiser

The Isometry options allow you to toggle the corresponding edges in the Cayley graph and set each generator. When an entry is selected, you can modify it with an entry action or drag the point around on the complex plane input.

On the complex plane input, you can hold shift to only change the real or imaginary part of the input.

### Undo/redo and play/pause

You can undo a change to the matrices or an action (see below). For actions that animate, the play button can pause, resume, reverse, and replay the animation.

### Entry actions

- Plot indiscrete region: show a plot on the complex plane input of the (approximate) set of values for which the group is indiscrete. With one parameter selected in a pair of [parabolic](https://en.wikipedia.org/wiki/M%C3%B6bius_transformation#Parabolic_transforms) generators, this is the exterior of the famous [Riley slice](https://en.wikipedia.org/wiki/Riley_slice). This does not show isolated points of discrete groups buried inside the indiscrete set.

- Move to boundary: move the point to approximately the closest point on the boundary of the indiscrete set. This makes the group [geometrically infinite](https://en.wikipedia.org/wiki/Geometric_finiteness).

- Make determinant 1: set the entry to make the determinant 1, if possible.

### Examples

A list of example groups. I might give more detail at some point.

### Info panel

The text in the corner of the picture says whether a Dirichlet domain was found for the group. If one was, the group is discrete (up to rounding error), the limit set is accurate, and the type of the group is given:
- 'Finite'.
- '[Elementary](https://en.wikipedia.org/wiki/Kleinian_group#Elementary_and_reducible_Kleinian_groups)': infinite, but preserving a point or a pair of points of the sphere.
- 'Finite volume': the quotient of H3 by the group has finite volume, and the limit set is the whole sphere.
- '[Schottky](https://en.wikipedia.org/wiki/Schottky_group)': free, with every element [loxodromic](https://en.wikipedia.org/wiki/M%C3%B6bius_transformation#Loxodromic_transforms). The limit set is a Cantor set.
- '[Fuchsian](https://en.wikipedia.org/wiki/Fuchsian_group)': preserves a circle on the sphere, and the hemisphere to each side. ('Extended Fuchsian' groups swap the sides.)
- '[Quasifuchsian](https://en.wikipedia.org/wiki/Quasi-Fuchsian_group)': a punctured torus group whose limit set is a closed curve that isn't a circle. (Other quasifuchsian groups aren't recognised.)
- '[Geometrically finite](https://en.wikipedia.org/wiki/Geometric_finiteness)': any other group with a finite-sided domain.

'Details' shows more, such as the name of a finite or elementary group, the number of cusps, the orders of rotations, and the volume of the quotient. All of this is worked out numerically, so a group might be classified as a different type if it's extremely close to it.

If no domain was found, there are the following cases:
- The group is shown not to be discrete, for one of various possible reasons (eg. there is a violation of [Jørgensen's inequality](https://en.wikipedia.org/wiki/J%C3%B8rgensen%27s_inequality), or there is an [elliptic](https://en.wikipedia.org/wiki/M%C3%B6bius_transformation#Elliptic_transforms) element that looks like it has infinite order).
- The group 'looks' geometrically infinite. The faces found so far give a polyhedron containing the domain, and there are no known proofs of indiscreteness. Either the domain has a very large number of sides, or it has infinitely many, or the group is indiscrete but it takes a long search to prove it.
- 'Unknown'. This means something went very wrong.
- The entries of the matrices are too large to decide. Shorter generators of the same group may work.

The group will also be classified as one of a known kind if it can be identified. This is just a guess, since we are dealing with finite precision values.

- If tr[A, B] = -2, as for a punctured torus group, the guess comes from the [traces](https://en.wikipedia.org/wiki/Trace_%28linear_algebra%29) of the simple closed curves on the torus. Each path of curves whose traces stay small leads to a [degenerate](https://en.wikipedia.org/wiki/Kleinian_group#Degenerate_Kleinian_groups) end of the group, which can have none ('geometrically finite'), one (singly degenerate) or two (doubly degenerate).
- If the group is generated by two parabolic elements, there is only one end, a sphere with four punctures. The guess comes from the curves on that in the same way.
- Other groups are guessed to be 'geometrically infinite' when faces keep being found that don't fit together until there are 250, or until rounding error gets in the way, with some of the sphere still inside the polyhedron. A geometrically finite group that is extremely close to one that isn't can do this too. 'Details' says how many degenerate ends there seem to be, if it is one of the two kinds above. It also says whether the limit set looks like the whole sphere, which comes from how fast the part of the sphere inside shrinks as faces are added.

### Action

A list of modifications you can make to the group. These currently only apply to discrete groups.
- Pinch tubes to cusps: hyperbolic elements of the group correspond to loops in the quotient space, and the shortest ones can go around tubes. This action pinches as many of those tubes as possible down to cusps, making the elements parabolic. The resulting group still satisfies the same relations.
- Drop to geometrically infinite: if the group is discrete, this adjusts the entries to make it a geometrically infinite group. It preserves cusps and relations.
- Simplify generators: attempt to replace the generators with the shortest possible generators (in terms of edge length), while still generating the same group.

### Outside view

This shows the group as seen in the Poincaré ball model.

- The Poincaré ball may be rotated by dragging the mouse, and scaled by scrolling.

- The matrices can also be changed by dragging the vertices in the tree that are adjacent to the origin vertex, and dragging the corresponding edge to apply a rotation. The position and rotation of these vertices uniquely determine the generators, except for those that fix the origin. 

- The red edges correspond to isometry 1, and the blue edges correspond to isometry 2. The darker shade (lighter shade in dark mode) indicates that the directed edge pointing away from the origin corresponds to the inverse of its generator.

- The limit set shows on the boundary when the group is discrete, and as a density map when the group is indiscrete.

- The Dirichlet domain shows as a set of sides. The app cannot compute every side for a geometrically infinite group; instead, an approximation is made and the unfinished region is covered in pink.

#### Settings

- The limit set options choose how the limit set is displayed. 'By generator' colours each part by the first letter of the words leading to it, with the colour adjusted by the next couple of letters following it. If the group has relations, then multiple words can lead to a point; in this case we pick one arbitrarily.

- 'Dirichlet domain' sets how the Dirichlet domain is drawn. 'Coloured' colours each face and adds a symbol to show how they pair up. A face that pairs with itself gets a special symmetrical symbol.

- The 'Animate' buttons show an animation of isometry 1 or 2 applied to the visualisation.

### Inside view

This shows a discrete group as it looks from the inside of the quotient space. You can drag to look around, fly with arrow keys, scroll/pinch, or WASD/QE, and reset the position with R.

The space is rendered with true [geodesics](https://en.wikipedia.org/wiki/Geodesic), which means light follows straight lines. Equivalently it is what you see at the centre of a Poincaré ball.
As in the outside view, the orbits of the origin and the corresponding edges in the Cayley graph are visible.

Each connected component of the boundary is visible as a different coloured sky. Edges of the Dirichlet domain in the space are black lines, while edges at infinity are grey lines painted on the sky. The faces have a coloured border inside the corresponding edges, and they are slightly tinted in their colour. The pink region is a wall that can't be passed through in geometrically infinite groups, where the full domain cannot be constructed. Gold rods show rotation axes.

### More settings

- 'Copy URL reference' copies a link to the group as it is shown, together with the settings from the outside view or the camera location and direction in the inside view, depending on which is shown.

- 'Theme' sets the colour scheme (light or dark mode).

## Optimisations

There are a lot of optimisations described in the [reference page](docs/reference.md). This is just a short summary.

- The main logic (like building the tree and constructing the Dirichlet domain) is built in Rust.
- When building the tree, we do a quick search for elements that move the centre the least. These are the elements we use to build our vertex list, along with those that glue the faces of the Dirichlet domain once it is known, which makes sure that no branches are missed. Then we fill in the edges and remaining vertices. Elements more than a certain distance away are cut off.
- When moving the ball or flying around, we apply cheaper rendering methods to make it faster. When the scene stops moving, we then apply the more expensive, higher quality render.
- When dragging or animating the matrix entries, the program recomputes the vertices on the existing tree if it is large, instead of building a new tree, then it rebuilds the tree when movement stops. This is less accurate but works in most cases. Small trees are rebuilt at every step.
- There is a low quality mode for mobile and lightweight devices.

## Development

`npm install`, then `npm run dev`.

The compiled `src/lib/core/h3_core.wasm` is checked in, so Rust is only needed to change the code in `wasm/`. After changing it, run `npm run build:wasm`, which needs Rust with the `wasm32-unknown-unknown` target. `npm run test:wasm` checks the results against groups whose limit sets are known.

## Further online reading

- [A Crash Course on Kleinian Groups](https://indico.ictp.it/event/a04195/session/7/contribution/5/material/0/0.pdf) by Caroline Series: short lecture notes that cover most of the ideas used here, including limit sets, Dirichlet domains, cusps and degenerate groups.
- [The Geometry and Topology of Three-Manifolds](https://library.slmath.org/books/gt3m/) by William Thurston: the classic notes, with chapters on Kleinian groups and orbifolds.
- [Indra's Pearls](http://klein.math.okstate.edu/IndrasPearls/) by David Mumford, Caroline Series and David Wright: a friendly book about drawing limit sets. The book is not available online, but there are nice illustrations and resources on the website.
