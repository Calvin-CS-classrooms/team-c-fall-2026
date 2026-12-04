import { createContext, useContext, type PropsWithChildren } from 'react';

/**
 * Lets a control inside a ScrollView pause its scrolling, e.g. the crowd
 * slider while a finger is on it. Otherwise a native ScrollView starts
 * scrolling as soon as the finger moves up or down, and the slider loses the
 * touch halfway through a drag.
 *
 * Outside a provider, locking does nothing.
 */
const ScrollLockContext = createContext<(locked: boolean) => void>(() => {});

/** For a control: returns a function that pauses (true) or resumes (false) the surrounding scroll. */
export function useScrollLock() {
  return useContext(ScrollLockContext);
}

/**
 * For a scroll container: wrap its content so controls inside can lock it.
 * Keep `locked` in state and pass `scrollEnabled={!locked}` to the ScrollView.
 */
export function ScrollLockProvider({ setLocked, children }: PropsWithChildren<{ setLocked: (locked: boolean) => void }>) {
  return <ScrollLockContext.Provider value={setLocked}>{children}</ScrollLockContext.Provider>;
}
