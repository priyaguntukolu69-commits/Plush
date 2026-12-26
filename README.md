# Plunk: a sparkling-soda store built around a floating can

React + Vite + three.js. Plunk is an invented brand and checkout is a demo.

    npm install
    npm run dev       # local development
    npm run build     # one self-contained file in dist/index.html

## What to try
- Drag the can to throw it; drag it quickly back and forth to shake it into a fizz burst.
- Drag across the drink to stir the waves and push the fruit around.
- Pick a flavour to flood the screen and switch.
- Fill a mixed 12-pack and stock it in the fridge.

## Where things are
- `src/flavours.js`: names, colours, tasting notes, pack size and price
- `src/three/scene.js`: camera, can physics, pointer and shake handling, render loop
- `src/three/water.js`: height-field wave simulation and water shaders
- `src/three/can.js`, `fruit.js`, `fizz.js`: procedural can, fruit, ice and bubbles
- `src/components/`: flavour flood and fridge cart
- `src/useCart.js`: cart state, saved in the browser

The physics is a small custom solver (buoyancy points, springs, damping), with no physics library.
All art is generated in code.
