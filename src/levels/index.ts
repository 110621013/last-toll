import type { LevelDef } from './builder';
import { graveyard } from './01-graveyard';
import { bastion } from './02-bastion';
import { cathedral } from './03-cathedral';
import { town } from './04-town';
import { foundry } from './05-foundry';
import { origin } from './06-origin';

export const LEVELS: LevelDef[] = [graveyard, bastion, cathedral, town, foundry, origin];
