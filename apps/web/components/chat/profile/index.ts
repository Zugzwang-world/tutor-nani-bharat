// Agent profiles. Other parts only need these two:
//   openProfile("routine")  → opens that agent's full-screen profile
//   <ProfileHost />         → mounted once inside MessageList
export { openProfile, closeProfile } from "./store";
export { ProfileHost } from "./profile-host";
