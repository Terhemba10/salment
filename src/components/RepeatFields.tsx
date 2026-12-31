"use client";
import { EVERY } from "@/lib/repeat";
import { Repeat } from "@/lib/types";

/** Form fields "repeat" and "paused". Choosing "Does not repeat" stops it. */
export default function RepeatFields({ repeat }: { repeat?: Repeat }) {
  return (
    <>
      <label>
        Repeat
        <select name="repeat" defaultValue={repeat?.every ?? ""}>
          <option value="">Does not repeat</option>
          {EVERY.map((e) => (
            <option key={e} value={e}>
              {e[0].toUpperCase() + e.slice(1)}
            </option>
          ))}
        </select>
      </label>
      {repeat && (
        <label className="check">
          <input type="checkbox" name="paused" defaultChecked={repeat.paused} />
          Pause repeating
        </label>
      )}
    </>
  );
}
