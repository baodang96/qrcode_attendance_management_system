package com.example.attendance.util;

/**
 * Utility class to calculate GPS distance using the Haversine formula.
 * Distance returned in meters.
 */
public final class GeoUtils {

    private static final double EARTH_RADIUS_METERS = 6_371_000.0;

    private GeoUtils() {}

    /**
     * Calculates the great-circle distance between two points on the Earth's surface
     * using the Haversine formula.
     *
     * @param lat1 Latitude of point 1 in degrees
     * @param lon1 Longitude of point 1 in degrees
     * @param lat2 Latitude of point 2 in degrees
     * @param lon2 Longitude of point 2 in degrees
     * @return Distance in meters
     */
    public static double haversineDistance(
            double lat1, double lon1,
            double lat2, double lon2) {

        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);

        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                 + Math.cos(Math.toRadians(lat1))
                 * Math.cos(Math.toRadians(lat2))
                 * Math.sin(dLon / 2) * Math.sin(dLon / 2);

        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return EARTH_RADIUS_METERS * c;
    }

    /**
     * Checks if the student's location is within the allowed radius of the session.
     *
     * @param sessionLat Latitude of the classroom/session
     * @param sessionLon Longitude of the classroom/session
     * @param studentLat Latitude of the student device
     * @param studentLon Longitude of the student device
     * @param maxRadiusMeters Maximum allowed distance in meters
     * @return true if within radius, false otherwise
     */
    public static boolean isWithinRadius(
            double sessionLat, double sessionLon,
            double studentLat, double studentLon,
            double maxRadiusMeters) {
        double distance = haversineDistance(sessionLat, sessionLon, studentLat, studentLon);
        return distance <= maxRadiusMeters;
    }
}
