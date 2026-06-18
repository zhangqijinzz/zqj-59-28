import { create } from "zustand";
import { getStoryById, getStoryNode, StoryNode, Story } from "@/data/mockStories";
import { useUserStore } from "./useUserStore";

interface SafetyState {
  currentStoryId: string | null;
  currentNodeId: string | null;
  isTyping: boolean;
  displayedText: string;
  history: string[];
  showChoices: boolean;
  selectedChoice: number | null;
  showResult: boolean;
  earnedBadge: boolean;
  completedStories: string[];
  startStory: (storyId: string) => void;
  skipTyping: () => void;
  handleChoose: (nextNodeId: string, isCorrect?: boolean) => void;
  restartStory: () => void;
  exitStory: () => void;
  getCurrentStory: () => Story | null;
  getCurrentNode: () => StoryNode | null;
}

let typingTimer: ReturnType<typeof setInterval> | null = null;
let transitionTimer: ReturnType<typeof setTimeout> | null = null;

function clearTypingTimer() {
  if (typingTimer) {
    clearInterval(typingTimer);
    typingTimer = null;
  }
}

function clearTransitionTimer() {
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = null;
  }
}

function clearAllTimers() {
  clearTypingTimer();
  clearTransitionTimer();
}

export const useSafetyStore = create<SafetyState>((set, get) => ({
  currentStoryId: null,
  currentNodeId: null,
  isTyping: false,
  displayedText: "",
  history: [],
  showChoices: false,
  selectedChoice: null,
  showResult: false,
  earnedBadge: false,
  completedStories: [],

  getCurrentStory: () => {
    const { currentStoryId } = get();
    if (!currentStoryId) return null;
    return getStoryById(currentStoryId) || null;
  },

  getCurrentNode: () => {
    const { currentStoryId, currentNodeId } = get();
    if (!currentStoryId || !currentNodeId) return null;
    const story = getStoryById(currentStoryId);
    if (!story) return null;
    return getStoryNode(story, currentNodeId) || null;
  },

  startStory: (storyId) => {
    clearAllTimers();

    const story = getStoryById(storyId);
    if (!story) return;

    const startNode = story.nodes.find((n) => n.id === "start");
    if (!startNode) return;

    set({
      currentStoryId: storyId,
      currentNodeId: "start",
      history: ["start"],
      isTyping: true,
      displayedText: "",
      showChoices: false,
      selectedChoice: null,
      showResult: false,
      earnedBadge: false,
    });

    startTyping(startNode.text);
  },

  skipTyping: () => {
    const { isTyping, getCurrentNode } = get();
    if (!isTyping) return;

    const currentNode = getCurrentNode();
    if (!currentNode) return;

    clearTypingTimer();

    set({
      displayedText: currentNode.text,
      isTyping: false,
      showChoices: true,
    });
  },

  handleChoose: (nextNodeId, isCorrect) => {
    const { isTyping, getCurrentNode, history, currentStoryId } = get();
    if (isTyping) return;

    const currentNode = getCurrentNode();
    if (!currentNode) return;

    const choiceIndex = currentNode.choices?.findIndex(
      (c) => c.nextNodeId === nextNodeId
    );
    if (choiceIndex !== undefined && choiceIndex !== -1) {
      set({
        selectedChoice: choiceIndex,
        showResult: true,
        showChoices: false,
      });
    }

    clearTransitionTimer();
    transitionTimer = setTimeout(() => {
      const nextStory = getStoryById(currentStoryId!);
      const nextNode = nextStory?.nodes.find((n) => n.id === nextNodeId);

      if (nextNode) {
        set((state) => ({
          currentNodeId: nextNodeId,
          history: [...state.history, nextNodeId],
          isTyping: true,
          displayedText: "",
          showChoices: false,
          selectedChoice: null,
          showResult: false,
        }));

        startTyping(nextNode.text);

        if (
          nextNode.isEnding &&
          nextNode.endingType === "good" &&
          currentStoryId
        ) {
          const userStore = useUserStore.getState();
          const story = getStoryById(currentStoryId);
          if (story && !userStore.hasBadge(story.badge)) {
            userStore.addSafetyBadge(story.badge);
            userStore.addCoins(50);
            set({ earnedBadge: true });
          }
        }
      }
    }, 1500);
  },

  restartStory: () => {
    const storyId = get().currentStoryId;
    if (!storyId) return;
    get().startStory(storyId);
  },

  exitStory: () => {
    clearAllTimers();
    set({
      currentStoryId: null,
      currentNodeId: null,
      isTyping: false,
      displayedText: "",
      history: [],
      showChoices: false,
      selectedChoice: null,
      showResult: false,
      earnedBadge: false,
    });
  },
}));

function startTyping(text: string) {
  clearTypingTimer();

  let index = 0;
  const speed = 45;

  typingTimer = setInterval(() => {
    const state = useSafetyStore.getState();
    if (!state.isTyping) {
      clearTypingTimer();
      return;
    }

    index += 1;
    if (index >= text.length) {
      useSafetyStore.setState({
        displayedText: text,
        isTyping: false,
        showChoices: true,
      });
      clearTypingTimer();
    } else {
      useSafetyStore.setState({ displayedText: text.substring(0, index) });
    }
  }, speed);
}

export function getCurrentNode(): StoryNode | null {
  return useSafetyStore.getState().getCurrentNode();
}
