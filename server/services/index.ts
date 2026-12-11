export { authService, authServiceInstance } from './authService';
export { mediaService, mediaServiceInstance } from './mediaService';
export { libraryService, libraryServiceInstance } from './libraryService';
export { communityService, communityServiceInstance } from './communityService';
export { adminService, adminServiceInstance } from './adminService';
export { ownerService, ownerServiceInstance } from './ownerService';
export { aiService, aiServiceInstance } from './aiService';

export type {
  AuthService,
  MediaService,
  LibraryService,
  CommunityService,
  AdminService,
  OwnerService,
  AIService,
} from './authService'; // re-export types from first file