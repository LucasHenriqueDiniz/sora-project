import { create } from "zustand";

type EventTrigger = {
  type: "dialogCount" | "sceneCount" | "phaseCount" | "realTime";
  currentCount: number;
  targetCount: number;
};

type EventState = {
  isActive: boolean;
  returnScene?: string;
};

interface GameEvent {
  id: string;
  trigger: EventTrigger;
  sceneId: string;
  state: EventState;
  onComplete?: () => void;
}

interface EventStore {
  events: Record<string, GameEvent>;
  activeEvent?: string;
  returnScene?: string;

  // Event Management
  createEvent: (id: string, triggerType: EventTrigger["type"], targetCount: number, sceneId: string, onComplete?: () => void) => void;

  updateEventCount: (type: EventTrigger["type"]) => void;
  checkEvents: () => string | undefined; // Retorna o ID da cena do evento se algum for ativado
  completeEvent: (eventId: string) => void;
  setReturnScene: (scene: string) => void;
  getReturnScene: () => string | undefined;
  clearEvents: () => void;
}

export const useEventStore = create<EventStore>((set, get) => ({
  events: {},
  activeEvent: undefined,
  returnScene: undefined,

  createEvent: (id, triggerType, targetCount, sceneId, onComplete) => {
    set((state) => ({
      events: {
        ...state.events,
        [id]: {
          id,
          trigger: {
            type: triggerType,
            currentCount: 0,
            targetCount,
          },
          sceneId,
          state: {
            isActive: true,
          },
          onComplete,
        },
      },
    }));
  },

  updateEventCount: (type) => {
    set((state) => {
      const updatedEvents = { ...state.events };
      let eventTriggered = false;

      Object.keys(updatedEvents).forEach((key) => {
        const event = updatedEvents[key];
        if (event.state.isActive && event.trigger.type === type) {
          event.trigger.currentCount++;

          console.log(`Event ${event.id} count updated:`, {
            current: event.trigger.currentCount,
            target: event.trigger.targetCount,
          });

          if (event.trigger.currentCount >= event.trigger.targetCount) {
            eventTriggered = true;
            state.activeEvent = event.id;
          }
        }
      });

      return { events: updatedEvents };
    });
  },

  checkEvents: () => {
    const state = get();
    const activeEvent = state.events[state.activeEvent || ""];
    return activeEvent?.sceneId;
  },

  completeEvent: (eventId) => {
    console.log(`Completing event: ${eventId}`);
    const event = get().events[eventId];
    if (event?.onComplete) {
      event.onComplete();
    }
    set((state) => {
      const { [eventId]: removed, ...restEvents } = state.events;
      return {
        events: restEvents,
        activeEvent: undefined,
        returnScene: undefined,
      };
    });
  },

  setReturnScene: (scene) => {
    set({ returnScene: scene });
  },

  getReturnScene: () => {
    return get().returnScene;
  },

  clearEvents: () => {
    set({
      events: {},
      activeEvent: undefined,
      returnScene: undefined,
    });
  },
}));
