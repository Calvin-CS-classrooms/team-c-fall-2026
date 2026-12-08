// Mock opening hours (mirrors the locationHours table): one row per opening
// period. dayOfWeek is 0 (Sunday) to 6 (Saturday); a closesAt at or before
// opensAt runs past midnight. A day with no rows is closed.

const academicWeek = (locationId, firstId) => [
  ...[1, 2, 3, 4, 5].map((dayOfWeek, index) => ({
    id: firstId + index,
    locationId,
    dayOfWeek,
    opensAt: "07:00:00",
    closesAt: "01:00:00",
  })),
  { id: firstId + 5, locationId, dayOfWeek: 6, opensAt: "07:30:00", closesAt: "20:00:00" },
];

const locationHours = [
  // Hiemenga Hall: student card access to academic buildings.
  ...academicWeek(3, 1),
  // Hoogenboom Health & Recreation Center: closed over the late morning on weekdays.
  ...[1, 2, 3, 4, 5].flatMap((dayOfWeek, index) => [
    { id: 20 + index * 2, locationId: 6, dayOfWeek, opensAt: "06:00:00", closesAt: "09:00:00" },
    { id: 21 + index * 2, locationId: 6, dayOfWeek, opensAt: "12:00:00", closesAt: "21:00:00" },
  ]),
  { id: 40, locationId: 6, dayOfWeek: 0, opensAt: "13:00:00", closesAt: "17:00:00" },
];

module.exports = locationHours;
