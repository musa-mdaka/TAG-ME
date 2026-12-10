import {
  Briefcase,
  Building2,
  Calendar,
  Car,
  GraduationCap,
  HeartPulse,
  Home,
  Layers,
  Palette,
  Scissors,
  Truck,
  Utensils,
} from 'lucide-react';

export function CategoryIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  switch (name) {
    case 'Home':
      return <Home className={className} aria-hidden="true" />;
    case 'Car':
      return <Car className={className} aria-hidden="true" />;
    case 'Scissors':
      return <Scissors className={className} aria-hidden="true" />;
    case 'Briefcase':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'Palette':
      return <Palette className={className} aria-hidden="true" />;
    case 'GraduationCap':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'Utensils':
      return <Utensils className={className} aria-hidden="true" />;
    case 'Calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'HeartPulse':
      return <HeartPulse className={className} aria-hidden="true" />;
    case 'Building2':
      return <Building2 className={className} aria-hidden="true" />;
    case 'Truck':
      return <Truck className={className} aria-hidden="true" />;
    default:
      return <Layers className={className} aria-hidden="true" />;
  }
}
