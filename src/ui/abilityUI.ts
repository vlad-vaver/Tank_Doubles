import { Scene } from "@babylonjs/core";
import { ABILITIES, AbilityId } from "../../shared/abilityConfig";
import type { NetworkTankState } from "../network/connection";

export function setupAbilityUI(
    scene: Scene,
    isEnabled: () => boolean,
    getState: () => NetworkTankState | undefined
): void {

    const panel = document.getElementById("gunnerAbilities")!;
    const activation = document.getElementById("abilityActivation")!;
    const title = document.getElementById("abilityActivationTitle")!;
    const keys = document.getElementById("abilityActivationKeys")!;
    const progress = document.getElementById("abilityActivationProgress")!;
    const hint = document.getElementById("abilityActivationHint")!;

    const cards = new Map<AbilityId, {
        card: HTMLElement;
        status: HTMLElement;
        fill: HTMLElement;
        key: HTMLElement;
    }>();

    // Создаём карточки всех способностей
    for (const id of Object.keys(ABILITIES) as AbilityId[]) {

        const config = ABILITIES[id];
        const card = document.createElement("div");

        card.className = "abilityCard";

        card.innerHTML = `
            <div class="abilityIcon">${id === "smoke" ? "☁︎" : "◎"}</div>
            <div class="abilityInfo">
                <div class="abilityName">${config.name}</div>
                <div class="abilityStatus"></div>
                <div class="abilityTrack">
                    <div class="abilityFill"></div>
                </div>
            </div>
            <div class="abilityKey"></div>
        `;

        panel.appendChild(card);

        cards.set(id, {
            card,
            status: card.querySelector<HTMLElement>(".abilityStatus")!,
            fill: card.querySelector<HTMLElement>(".abilityFill")!,
            key: card.querySelector<HTMLElement>(".abilityKey")!
        });
    }

    let lastAttempt = -1;
    let lastErrors = 0;
    let errorUntil = 0;

    // Обновляем интерфейс каждый кадр
    scene.onBeforeRenderObservable.add(() => {

        const state = getState();

        const visible =
            isEnabled() &&
            !!state &&
            state.hp > 0;

        panel.hidden = !visible;
        activation.hidden = !visible || !state?.selectedAbility;

        if (!visible || !state) return;

        // Обновляем карточки способностей
        cards.forEach((ui, id) => {

            const config = ABILITIES[id];
            const ability = state.abilities?.get(id);

            if (!ability) return;

            const active = ability.activeRemaining > 0;
            const ready = !active && ability.cooldownRemaining <= 0;
            const selected = state.selectedAbility === id;

            ui.card.classList.toggle("ready", ready);
            ui.card.classList.toggle("active", active);
            ui.card.classList.toggle("selected", selected);

            if (active) {

                ui.status.textContent = "АКТИВЕН";
                ui.key.textContent =
                    `${Math.ceil(ability.activeRemaining)} с`;

                ui.fill.style.width =
                    `${100 * ability.activeRemaining / config.duration}%`;

            } else if (ready) {

                ui.status.textContent = selected ? "АКТИВАЦИЯ" : "ГОТОВ";
                ui.key.textContent = config.key.replace("Key", "");
                ui.fill.style.width = "100%";

            } else {

                ui.status.textContent = "ПЕРЕЗАРЯДКА";
                ui.key.textContent =
                    `${Math.ceil(ability.cooldownRemaining)} с`;

                ui.fill.style.width =
                    `${100 * (1 - ability.cooldownRemaining / config.cooldown)}%`;
            }
        });

        if (activation.hidden) return;

        const id = state.selectedAbility as AbilityId;
        const config = ABILITIES[id];

        if (!config) {
            activation.hidden = true;
            return;
        }

        // Формируем комбинацию при начале новой попытки
        if (lastAttempt !== state.abilityAttemptId) {

            lastAttempt = state.abilityAttemptId;
            lastErrors = 0;
            errorUntil = 0;

            title.textContent = `АКТИВАЦИЯ: ${config.name.toUpperCase()}`;
            hint.textContent =
                `${config.key.replace("Key", "")} — отмена`;

            keys.replaceChildren(
                ...Array.from(config.sequence, digit => {

                    const cell = document.createElement("span");
                    cell.textContent = digit;

                    return cell;
                })
            );
        }

        // Подсвечиваем ошибку ввода
        if (state.abilityErrors > lastErrors) {
            errorUntil = performance.now() + 250;
        }

        lastErrors = state.abilityErrors;

        activation.classList.toggle(
            "error",
            performance.now() < errorUntil
        );

        // Подсвечиваем прогресс комбинации
        Array.from(keys.children).forEach((cell, index) => {

            cell.classList.toggle(
                "done",
                index < state.abilityProgress
            );

            cell.classList.toggle(
                "next",
                index === state.abilityProgress
            );
        });

        progress.textContent =
            `${state.abilityProgress}/${config.sequence.length}`;
    });
}