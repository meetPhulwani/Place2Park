import type { ReactNode } from "react";
import Briefcase from "lucide-react-native/icons/briefcase";
import Building2 from "lucide-react-native/icons/building-2";
import Car from "lucide-react-native/icons/car";
import Bike from "lucide-react-native/icons/bike";
import CircleParking from "lucide-react-native/icons/circle-parking";
import Fence from "lucide-react-native/icons/fence";
import Home from "lucide-react-native/icons/home";
import Hotel from "lucide-react-native/icons/hotel";
import Landmark from "lucide-react-native/icons/landmark";
import Layers from "lucide-react-native/icons/layers";
import Lock from "lucide-react-native/icons/lock";
import MoreHorizontal from "lucide-react-native/icons/more-horizontal";
import Shield from "lucide-react-native/icons/shield";
import Store from "lucide-react-native/icons/store";
import Sun from "lucide-react-native/icons/sun";
import Video from "lucide-react-native/icons/video";
import Zap from "lucide-react-native/icons/zap";
import { colors } from "../../constants/theme";

const tone = (selected: boolean) => (selected ? colors.blue : colors.charcoal);

export function listingOptionIcon(name: string, selected: boolean): ReactNode {
  const color = tone(selected);
  const props = { color, size: 20, strokeWidth: 2 } as const;
  switch (name) {
    case "home":
      return <Home {...props} />;
    case "building":
      return <Building2 {...props} />;
    case "road":
      return <CircleParking {...props} />;
    case "store":
      return <Store {...props} />;
    case "briefcase":
      return <Briefcase {...props} />;
    case "hotel":
      return <Hotel {...props} />;
    case "landmark":
      return <Landmark {...props} />;
    case "more":
      return <MoreHorizontal {...props} />;
    case "lock":
      return <Lock {...props} />;
    case "sun":
      return <Sun {...props} />;
    case "basement":
    case "ground":
    case "podium":
    case "rooftop":
    case "street":
      return <Layers {...props} />;
    case "car":
      return <Car {...props} />;
    case "bike":
      return <Bike {...props} />;
    case "both":
      return <Car {...props} />;
    case "covered":
      return <Home {...props} />;
    case "ev":
      return <Zap {...props} />;
    case "cctv":
      return <Video {...props} />;
    case "shield":
      return <Shield {...props} />;
    case "gate":
      return <Fence {...props} />;
    default:
      return <CircleParking {...props} />;
  }
}
