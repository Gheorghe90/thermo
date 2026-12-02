export const colors = {
  bg: '#0E1013',
  card: '#1B1E23',
  cardRaised: '#1F2227',
  cardHeat: '#3A2414',
  border: '#2A2D33',
  text: '#F2F3F5',
  secondary: '#9BA1AB',
  heat: '#FF8A3D',
  heatSoft: '#FFB07A',
  onHeat: '#1A0E05',
  cool: '#8EC5FF',
  ok: '#5CC8A1',
  warn: '#F5C451',
  danger: '#FF8A7A',
  dialTrack: '#1F2228',
  dialFrom: '#FFC371',
  dialTo: '#FF5F2E',
  tabBar: '#15171B',
};

export const radius = { sm: 12, md: 16, lg: 20, xl: 24 };

export const temp = (v?: number | null) => (v == null ? '--' : `${v.toFixed(1)}°`);
