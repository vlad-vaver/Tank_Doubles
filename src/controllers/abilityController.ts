import { ABILITIES, AbilityId } from "../../shared/abilityConfig";
import type { NetworkTankState } from "../network/connection";

export function setupAbilityController(
    isEnabled: () => boolean,
    send: (type: string, input: object) => void,
    getState: () => NetworkTankState | undefined
): void {

    window.addEventListener("keydown", event => {

        if (!isEnabled() || event.repeat ||
            event.ctrlKey || event.altKey || event.metaKey) return;

        const state = getState();

        if (!state || state.hp <= 0) return;

        // Выбираем способность по назначенной клавише
        for (const id of Object.keys(ABILITIES) as AbilityId[]) {

            const config = ABILITIES[id];

            if (event.code !== config.key) continue;

            // Отменяем комбинацию повторным нажатием клавиши
            if (state.selectedAbility === id) {

                event.preventDefault();

                send("cancelAbility", {
                    attemptId: state.abilityAttemptId
                });

                return;
            }

            const ability = state.abilities?.get(id);

            if (!ability ||
                ability.cooldownRemaining > 0 ||
                ability.activeRemaining > 0) return;

            event.preventDefault();

            send("selectAbility", { abilityId: id });

            return;
        }

        // Проверяем наличие выбранной способности
        if (!state.selectedAbility) return;

        // Принимаем цифры с клавиатуры и NumPad
        if (!/^(Digit|Numpad)[0-9]$/.test(event.code)) return;

        event.preventDefault();

        send("abilityInput", {
            key: Number(event.code.slice(-1)),
            attemptId: state.abilityAttemptId
        });
    });
}