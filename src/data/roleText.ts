import type { Role } from '../lib/types';

/** What each Mafia role does, in the words on its card. */
export const roleDescriptions: Record<Role, string> = {
  mafia: 'Pick somebody off every night. By day, be as shocked as everyone else.',
  detective: 'Look into one player each night and learn whose side they are on.',
  doctor: 'Sit up with one player each night. If somebody comes for them, they live.',
  civilian: 'You have no tricks, only a vote and a good look at people. Find the Mafia.',
  vigilante: 'You have a gun and a conscience. Shoot the Mafia. Shoot one of your own and the guilt kills you.',
  mayor: 'Your vote counts twice. Use it well.',
  serial_killer: 'One a night, every night, until there is only you.',
  jester: 'Get the Town to vote you out. That is the whole job.',
  bodyguard: 'Stand in front of one player each night. If they are attacked, you die in their place.',
  medium: 'Talk to the dead at night. They know things.',
  escort: 'Keep one player busy each night. Whatever they had planned does not happen.',
  veteran: 'Sit up armed, and everyone who visits you dies. Everyone.',
  lookout: 'Watch one house each night and see who comes to the door.',
  spy: 'You have the Mafia’s phone. Every night you hear where they went.',
  framer: 'Plant something on one player each night, so the Detective sees Mafia.',
  survivor: 'You owe nobody anything. Be alive when it ends.',
  executioner: 'There is one person you want voted out. Make the Town do it.',
  witch: 'Take over one player each night and send them wherever you like.',
};
