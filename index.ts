import { registerRootComponent } from "expo";
import App from "./App";
import { startSeasonalIcon } from "./src/seasonalIconSwitcher";
registerRootComponent(App);
startSeasonalIcon();
