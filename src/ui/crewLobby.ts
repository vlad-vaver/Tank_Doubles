import type { NetworkLobbyState } from "../network/connection";

const crewLobby = document.getElementById("crewLobby")!;
const roomName = document.getElementById("crewRoomName")!;
const lobbyInfo = document.getElementById("crewLobbyInfo")!;
const lobbyStatus = document.getElementById("crewLobbyStatus")!;

const readyButton = document.getElementById(
    "readyButton"
) as HTMLButtonElement;

const startBattleButton = document.getElementById(
    "startBattleButton"
) as HTMLButtonElement;

const slots = document.querySelectorAll<HTMLButtonElement>(
    ".crewSlot"
);

// Текущий статус готовности своего игрока
let localPlayerReady = false;

// Обновляем интерфейс внутреннего лобби
export function updateCrewLobby(
    state: NetworkLobbyState,
    sessionId: string
): void {

    const localPlayer = state.players.get(sessionId);

    if (!localPlayer) return;
    localPlayerReady = localPlayer.isReady;

    roomName.textContent = state.roomName;

    lobbyInfo.textContent =
        `Игроков: ${state.players.size} / 4`;

    // Обновляем каждое место в экипажах
    slots.forEach(slot => {

        const tankId = slot.dataset.tank;
        const role = slot.dataset.role;

        const occupant = Array.from(
            state.players.entries()
        ).find(([, player]) =>
            player.tankId === tankId &&
            player.role === role
        );

        const player = occupant?.[1];
        const isLocal = occupant?.[0] === sessionId;

        const playerLabel = slot.querySelector(".crewPlayer")!;
        const readyLabel = slot.querySelector(".crewReady")!;

        playerLabel.textContent = player
            ? player.playerName + (player.isHost ? " (Хост)" : "")
            : "Свободно";

        readyLabel.textContent = player
            ? (player.isReady ? "Готов" : "Не готов")
            : "";

        // Обновляем визуальные состояния места
        slot.classList.toggle("occupied", !!player);
        slot.classList.toggle("selected", isLocal);
        slot.classList.toggle("ready", player?.isReady === true);

        // Запрещаем выбор чужого занятого места
        slot.disabled = !!player && !isLocal;
    });

    // Обновляем кнопки управления лобби
    readyButton.disabled =
        !localPlayer.tankId || !localPlayer.role;

    readyButton.textContent =
        localPlayer.isReady ? "Не готов" : "Готов";

    startBattleButton.hidden = !localPlayer.isHost;

    // Проверяем, что все участники выбрали места
    const allPlayersAssigned = Array.from(
        state.players.values()
    ).every(player => !!player.tankId && !!player.role);

    startBattleButton.disabled =
        !localPlayer.isHost || !allPlayersAssigned;

    lobbyStatus.textContent = localPlayer.tankId
        ? "Ожидание начала боя"
        : "Выберите экипаж и роль";
}

// Управляем видимостью внутреннего лобби
export function setCrewLobbyVisible(visible: boolean): void {
    crewLobby.hidden = !visible;
}

// Обрабатываем выбор места в экипаже
export function setupCrewLobby(
    onSelectSlot: (tankId: string, role: string) => void,
    onSetReady: (isReady: boolean) => void,
    onStartBattle: () => void
): void {

    slots.forEach(slot => {

        slot.addEventListener("click", () => {

            if (slot.disabled) return;

            const tankId = slot.dataset.tank;
            const role = slot.dataset.role;

            if (!tankId || !role) return;

            onSelectSlot(tankId, role);
        });
    });

    // Переключаем статус готовности
    readyButton.addEventListener("click", () => {

        if (readyButton.disabled) return;

        onSetReady(!localPlayerReady);
    });

    // Отправляем запрос на запуск боя
    startBattleButton.addEventListener("click", () => {

        if (startBattleButton.disabled) return;

        onStartBattle();
    });
}