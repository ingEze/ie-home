import { cloudRepository, isCloud } from './cloud';
import { localRepository, type DataRepository } from './storage';

export const repository: DataRepository = isCloud ? cloudRepository : localRepository;
