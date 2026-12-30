import { specAtHand, useStore } from '../app/store';
import { trainType } from '../data/trains';

/** How many vehicles the train has. */
export function CarsStepper() {
  const spec = useStore(specAtHand);
  const setCars = useStore((s) => s.setCars);
  const { min, max, step = 1 } = trainType(spec.type).cars;
  const some = step === 1 ? '一' : step === 2 ? '两' : step;
  return (
    <div className="stepper">
      <button onClick={() => setCars(spec.cars - step)} disabled={spec.cars <= min} aria-label={`减${some}节`}>
        −
      </button>
      <span>{spec.cars} 节</span>
      <button onClick={() => setCars(spec.cars + step)} disabled={spec.cars >= max} aria-label={`加${some}节`}>
        +
      </button>
    </div>
  );
}
