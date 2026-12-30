import * as THREE from 'three';
import { type Assembly, type Model, once, rod } from '../../drawing/build';
import { paint } from '../../drawing/ink';
import { type CarShape, motorCar } from '../../scenery/kit/vehicles';
import { Site } from '../../scenery/kit/site';
import { M, loft } from '../kit';

/** New cars on their way from the works to the dealers. */

/** Where something that is made with its nose towards the viewer goes on a wagon: at so far along and so high, nose forwards. */
export const aboard = (x: number, y: number, z = 0, scale: [number, number, number] = [1, 1, 1]): THREE.Matrix4 =>
  new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).scale(new THREE.Vector3(...scale));

const car = (colour: string, shape: CarShape): Model =>
  once(`load:car:${colour}:${shape}`, () => {
    const b = new Site();
    motorCar(b, colour, shape);
    return b.model();
  });

/** One that anybody can see. It is as low as cars were when they went by rail. */
export const bareCar = (kit: Assembly, x: number, y: number, colour: string, shape: CarShape): Assembly => kit.stand(car(colour, shape), aboard(x, y, 0, [1, 0.86, 1]));

/** Its height under a cover at distances from its middle. */
const COVER = [[-14.4, 1.4], [-14.2, 3.4], [-13.2, 4.7], [-9, 5.4], [-7.4, 6.3], [-5, 8], [-1.5, 8.35], [2, 8.2], [5, 7], [7.6, 5.4], [11.6, 4.7], [13.6, 3.9], [14.3, 2.8], [14.4, 1.4]];

/** One that is tied up in a cover against soot and stones, under which its tyres show. */
export function coveredCar(kit: Assembly, x: number, y: number): void {
  const cover = once('load:cover', () =>
    loft(
      COVER.map(([along, high]) =>
        Array.from({ length: 15 }, (_, i): [number, number, number] => {
          const [c, s] = [Math.cos((Math.PI * i) / 14), Math.sin((Math.PI * i) / 14)];
          // the hem hangs in folds
          const hem = i % 14 ? 0 : 0.35 * Math.sin(along * 2.1);
          return [along, 0.8 + hem + (high - 0.8) * s ** 0.55, 5.6 * Math.sign(c) * Math.abs(c) ** 0.5];
        }),
      ),
      0.5,
    ),
  );
  kit.add(paint('#93524d'), cover.clone().translate(x, y, 0));
  for (const d of [-8.4, 8.2]) for (const z of [-4.4, 4.4]) kit.add(M.grille, rod(1.6, 1.1, 'z', x + d, y + 1.6, z, 16));
}
