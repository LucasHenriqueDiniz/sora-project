import { create } from "zustand";

type EventCallback = () => void;

interface TimerStore {
  // Contadores
  sceneCount: number;
  phaseCount: number;

  // Eventos
  createSceneEvent: (scenes: number, callback: EventCallback) => void;
  createPhaseEvent: (phases: number, callback: EventCallback) => void;
  createTimeEvent: (seconds: number, callback: EventCallback) => void;
  createScheduledEvent: (time: string, callback: EventCallback) => void; // "HH:mm"
  createDialogEvent: (dialogs: number, callback: EventCallback) => void;

  // Atualizações
  incrementSceneCount: () => void;
  incrementPhaseCount: () => void;
  updateTimers: (deltaTime: number) => void;
  incrementDialogCount: () => void;

  // Utilitários
  clearAllEvents: () => void;
}

type TimedEvent = {
  type: "scene" | "phase" | "time" | "scheduled" | "dialog";
  target: number;
  current: number;
  callback: EventCallback;
  scheduledTime?: string;
};

const useTimerStore = create<TimerStore & { events: TimedEvent[] }>((set, get) => ({
  sceneCount: 0,
  phaseCount: 0,
  events: [],

  createSceneEvent: (scenes, callback) => {
    set((state) => ({
      events: [
        ...state.events,
        {
          type: "scene",
          target: scenes,
          current: 0,
          callback,
        },
      ],
    }));
  },

  createPhaseEvent: (phases, callback) => {
    set((state) => ({
      events: [
        ...state.events,
        {
          type: "phase",
          target: phases,
          current: 0,
          callback,
        },
      ],
    }));
  },

  createTimeEvent: (seconds, callback) => {
    set((state) => ({
      events: [
        ...state.events,
        {
          type: "time",
          target: seconds * 1000, // Converter para milissegundos
          current: 0,
          callback,
        },
      ],
    }));
  },

  createScheduledEvent: (time, callback) => {
    set((state) => ({
      events: [
        ...state.events,
        {
          type: "scheduled",
          target: 0,
          current: 0,
          scheduledTime: time,
          callback,
        },
      ],
    }));
  },

  createDialogEvent: (dialogs, callback) => {
    set((state) => ({
      events: [
        ...state.events,
        {
          type: "dialog",
          target: dialogs,
          current: 0,
          callback,
        },
      ],
    }));
  },

  incrementSceneCount: () => {
    set((state) => {
      const newCount = state.sceneCount + 1;
      const events = [...state.events];

      // Verificar eventos baseados em cenas
      events.forEach((event, index) => {
        if (event.type === "scene") {
          event.current++;
          if (event.current >= event.target) {
            event.callback();
            events.splice(index, 1);
          }
        }
      });

      return { sceneCount: newCount, events };
    });
  },

  incrementPhaseCount: () => {
    set((state) => {
      const newCount = state.phaseCount + 1;
      const events = [...state.events];

      // Verificar eventos baseados em fases
      events.forEach((event, index) => {
        if (event.type === "phase") {
          event.current++;
          if (event.current >= event.target) {
            event.callback();
            events.splice(index, 1);
          }
        }
      });

      return { phaseCount: newCount, events };
    });
  },

  updateTimers: (deltaTime) => {
    set((state) => {
      const events = [...state.events];
      const now = new Date();
      const currentTime = `${now.getHours()}:${now.getMinutes()}`;

      events.forEach((event, index) => {
        if (event.type === "time") {
          event.current += deltaTime;
          if (event.current >= event.target) {
            event.callback();
            events.splice(index, 1);
          }
        } else if (event.type === "scheduled" && event.scheduledTime === currentTime) {
          event.callback();
          events.splice(index, 1);
        }
      });

      return { events };
    });
  },

  incrementDialogCount: () => {
    set((state) => {
      const events = [...state.events];

      // Verificar eventos baseados em diálogos
      events.forEach((event, index) => {
        if (event.type === "dialog") {
          event.current++;
          console.log(`Dialog event progress: ${event.current}/${event.target}`);
          if (event.current >= event.target) {
            console.log("Dialog event triggered");
            event.callback();
            events.splice(index, 1);
          }
        }
      });

      return { events };
    });
  },

  clearAllEvents: () => set({ events: [], sceneCount: 0, phaseCount: 0 }),
}));

export { useTimerStore };
