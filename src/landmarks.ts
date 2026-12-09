import type { MapBuilding } from './data';

export interface Landmark {
  /** Must match the building's name in the map data (`n`). */
  name: string;
  /** glTF model in `public/`, made in Blender: 1 unit = 1 m, origin at ground level at the footprint centre. */
  model: string;
  /** Where the model's origin goes, in map meters. */
  x: number;
  z: number;
  /** Turn, clockwise seen from above. */
  rotationDegrees: number;
}

/** Buildings drawn from a hand-made model instead of a generated block. Sources are in `assets/landmarks/`. */
export const LANDMARKS: Landmark[] = [
  { name: 'Bryan Hall', model: 'models/landmarks/bryan_hall.glb', x: 905.88, z: -32.56, rotationDegrees: 0 },
  { name: 'Stimson Hall', model: 'models/landmarks/stimson_hall.glb', x: 950.65, z: 246.49, rotationDegrees: 0 },
  { name: 'Compton Union Building', model: 'models/landmarks/compton_union_building.glb', x: 1126.26, z: -15.67, rotationDegrees: 0 },
  { name: 'Webster Hall', model: 'models/landmarks/webster_hall.glb', x: 1035.29, z: 256.08, rotationDegrees: 0 },
  { name: 'Neill Hall', model: 'models/landmarks/neill_hall.glb', x: 1013.47, z: 296.67, rotationDegrees: 0 },
  { name: 'Stevens Hall', model: 'models/landmarks/stevens_hall.glb', x: 832.21, z: -78.46, rotationDegrees: 0 },
  { name: 'Community/Duncan Dunn Hall', model: 'models/landmarks/community_duncan_dunn_hall.glb', x: 738.94, z: -183.87, rotationDegrees: 0 },
  { name: 'Thompson Hall', model: 'models/landmarks/thompson_hall.glb', x: 776.7, z: -26.22, rotationDegrees: 0 },
  { name: 'Holland Library', model: 'models/landmarks/holland_library.glb', x: 991.12, z: -21.24, rotationDegrees: 0 },
  { name: 'Wilmer-Davis Hall', model: 'models/landmarks/wilmer_davis_hall.glb', x: 798.51, z: -180.82, rotationDegrees: 0 },
  { name: 'Terrell Library', model: 'models/landmarks/terrell_library.glb', x: 1034.72, z: -42.49, rotationDegrees: 0 },
  { name: 'Elmina White Honors Hall', model: 'models/landmarks/elmina_white_honors_hall.glb', x: 690.84, z: -77.9, rotationDegrees: 0 },
  { name: 'Beasley Coliseum', model: 'models/landmarks/beasley_coliseum.glb', x: 1450.24, z: -480.31, rotationDegrees: 0 },
  { name: 'Streit Residence Hall', model: 'models/landmarks/streit_residence_hall.glb', x: 1230.51, z: -432.34, rotationDegrees: 0 },
  { name: 'Martin Stadium', model: 'models/landmarks/martin_stadium.glb', x: 1272.96, z: -62.44, rotationDegrees: 0 },
  { name: 'Rogers Hall', model: 'models/landmarks/rogers_hall.glb', x: 959.93, z: 562.29, rotationDegrees: 0 },
  { name: 'Orton Hall', model: 'models/landmarks/orton_hall.glb', x: 1040.34, z: 561.81, rotationDegrees: 0 },
  { name: 'Stephenson North', model: 'models/landmarks/stephenson_north.glb', x: 832.94, z: 490.64, rotationDegrees: 0 },
  { name: 'Northside Residence Hall', model: 'models/landmarks/northside_residence_hall.glb', x: 1178.88, z: -374.6, rotationDegrees: 0 },
  { name: 'Stephenson East', model: 'models/landmarks/stephenson_east.glb', x: 863.64, z: 577.36, rotationDegrees: 0 },
  { name: 'Stephenson South', model: 'models/landmarks/stephenson_south.glb', x: 840.4, z: 596.56, rotationDegrees: 0 },
  { name: 'Jordan Schnitzer Museum of Art', model: 'models/landmarks/jordan_schnitzer_museum.glb', x: 1178.47, z: 72.1, rotationDegrees: 0 },
  { name: 'The Spark: Academic Innovation Hub', model: 'models/landmarks/the_spark.glb', x: 863.27, z: 322.68, rotationDegrees: 0 },
  { name: 'Smith Center for Undergraduate Education', model: 'models/landmarks/smith_cue.glb', x: 1168.17, z: 135.27, rotationDegrees: 0 },
  { name: 'College Hall', model: 'models/landmarks/college_hall.glb', x: 971.06, z: 61.21, rotationDegrees: 0 },
  { name: 'Regents Hall', model: 'models/landmarks/regents_hall.glb', x: 1074.04, z: -371.54, rotationDegrees: 0 },
  { name: 'Wilson-Short Hall', model: 'models/landmarks/wilson_short_hall.glb', x: 1103.86, z: 72.66, rotationDegrees: 0 },
  { name: 'Kimbrough Music Building', model: 'models/landmarks/kimbrough_music_building.glb', x: 930.61, z: -126.16, rotationDegrees: 0 },
  { name: 'Murrow Hall', model: 'models/landmarks/murrow_hall.glb', x: 858.27, z: 34.11, rotationDegrees: 0 },
  { name: 'French Administration Building', model: 'models/landmarks/french_administration_building.glb', x: 1426.9, z: 73.55, rotationDegrees: 0 },
  { name: 'Johnson Tower', model: 'models/landmarks/johnson_tower.glb', x: 1084.25, z: 138.16, rotationDegrees: 0 },
  { name: 'Owen Science and Engineering Library', model: 'models/landmarks/owen_library.glb', x: 883.61, z: 232.97, rotationDegrees: 0 },
  { name: 'Global Scholars Hall', model: 'models/landmarks/global_scholars_hall.glb', x: 1028.63, z: -296.65, rotationDegrees: 0 },
  { name: 'Grimes Way Steam Plant', model: 'models/landmarks/grimes_way_steam_plant.glb', x: 1935.36, z: 253.09, rotationDegrees: 0 },
  { name: 'College Avenue Steam Plant', model: 'models/landmarks/college_avenue_steam_plant.glb', x: 457.58, z: 144.25, rotationDegrees: 0 },
  { name: 'WSU Water Tower', model: 'models/landmarks/wsu_water_tower.glb', x: 2314.59, z: -1022.44, rotationDegrees: 0 },
  { name: 'Physical Education Building', model: 'models/landmarks/physical_education_building.glb', x: 1051.79, z: -205.71, rotationDegrees: 0 },
  { name: 'Smith Gym', model: 'models/landmarks/smith_gym.glb', x: 994.18, z: -193.45, rotationDegrees: 0 },
  { name: 'Perham Residence Hall', model: 'models/landmarks/perham_residence_hall.glb', x: 1232.23, z: -518.49, rotationDegrees: 0 },
  { name: 'Bohler Athletic Complex', model: 'models/landmarks/bohler_athletic_complex.glb', x: 1127.16, z: -225.84, rotationDegrees: 0 },
  { name: 'Hollingbery Field House', model: 'models/landmarks/hollingbery_field_house.glb', x: 1204.58, z: -203.68, rotationDegrees: 0 },
  { name: 'Indoor Practice Facility', model: 'models/landmarks/indoor_practice_facility.glb', x: 1670.05, z: -302.25, rotationDegrees: 0 },
  { name: 'Student Recreation Center', model: 'models/landmarks/student_recreation_center.glb', x: 1723.57, z: -711.44, rotationDegrees: 0 },
  { name: 'Football Operations Building', model: 'models/landmarks/football_operations_building.glb', x: 1176.26, z: -101.6, rotationDegrees: 0 },
  { name: 'Indoor Batting Facility', model: 'models/landmarks/indoor_batting_facility.glb', x: 1728.43, z: -410.83, rotationDegrees: 0 },
  { name: 'Old City Hall', model: 'models/landmarks/old_city_hall.glb', x: -191.37, z: 257.82, rotationDegrees: 0 },
  { name: 'Pullman Police Department', model: 'models/landmarks/pullman_police_department.glb', x: -191.98, z: 300.62, rotationDegrees: 0 },
  { name: 'Pullman Depot Heritage Center', model: 'models/landmarks/pullman_depot_heritage_center.glb', x: -180.56, z: -56.48, rotationDegrees: 0 },
  { name: 'United States Post Office', model: 'models/landmarks/united_states_post_office.glb', x: -571.37, z: 1266.05, rotationDegrees: 0 },
  { name: 'Pullman City Hall', model: 'models/landmarks/pullman_city_hall.glb', x: -431.48, z: 1176.98, rotationDegrees: 0 },
  { name: 'Simpson United Methodist Church', model: 'models/landmarks/simpson_united_methodist_church.glb', x: -66.17, z: 7.72, rotationDegrees: 0 },
  { name: 'Sacred Heart Catholic Curch', model: 'models/landmarks/sacred_heart_catholic_curch.glb', x: 148.62, z: -218.58, rotationDegrees: 0 },
  { name: 'BellTower Event Venue', model: 'models/landmarks/belltower_event_venue.glb', x: 48.83, z: 196.3, rotationDegrees: 0 },
  { name: 'Neill Public Library', model: 'models/landmarks/neill_public_library.glb', x: -257.32, z: 15.66, rotationDegrees: 0 },
  { name: 'Lumberyard Food Hall', model: 'models/landmarks/lumberyard_food_hall.glb', x: -261.44, z: -87.97, rotationDegrees: 0 },
  { name: 'Paradise Creek', model: 'models/landmarks/paradise_creek.glb', x: -255.68, z: 254.55, rotationDegrees: 0 },
  { name: 'Community Congregational United Church of Christ', model: 'models/landmarks/community_congregational_ucc.glb', x: 351.42, z: -247.55, rotationDegrees: 0 },
  { name: 'Trinity Lutheran Church', model: 'models/landmarks/trinity_lutheran_church.glb', x: 1109.17, z: -872.58, rotationDegrees: 0 },
  { name: 'Pullman Presbyterian Church', model: 'models/landmarks/pullman_presbyterian_church.glb', x: 1292.17, z: -596.53, rotationDegrees: 0 },
  { name: 'St. James Episcopal Church', model: 'models/landmarks/st_james_episcopal_church.glb', x: 1098.17, z: -656.19, rotationDegrees: 0 },
  { name: 'Living Faith Fellowship Church', model: 'models/landmarks/living_faith_fellowship_church.glb', x: -733.17, z: 1047.94, rotationDegrees: 0 },
  { name: 'Emmanuel Baptist Church', model: 'models/landmarks/emmanuel_baptist_church.glb', x: 682.4, z: 1535.53, rotationDegrees: 0 },
  { name: 'Pullman Adventist Church', model: 'models/landmarks/pullman_adventist_church.glb', x: 797.21, z: 1576.86, rotationDegrees: 0 },
  { name: 'Dana Hall', model: 'models/landmarks/dana_hall.glb', x: 615.23, z: 114.13, rotationDegrees: 0 },
  { name: 'Sloan Hall', model: 'models/landmarks/sloan_hall.glb', x: 590.51, z: 2.63, rotationDegrees: 0 },
  { name: 'Daggy Hall', model: 'models/landmarks/daggy_hall.glb', x: 727.65, z: 150.55, rotationDegrees: 0 },
  { name: 'Morrill Hall', model: 'models/landmarks/morrill_hall.glb', x: 772.95, z: 74.85, rotationDegrees: 0 },
  { name: 'Cleveland Hall', model: 'models/landmarks/cleveland_hall.glb', x: 823.02, z: 249.68, rotationDegrees: 0 },
  { name: 'Todd Hall', model: 'models/landmarks/todd_hall.glb', x: 1013.36, z: 131.64, rotationDegrees: 0 },
  { name: 'Todd Hall Addition', model: 'models/landmarks/todd_hall_addition.glb', x: 1037.49, z: 84.64, rotationDegrees: 0 },
  { name: 'Abelson Hall', model: 'models/landmarks/abelson_hall.glb', x: 887.66, z: 164.47, rotationDegrees: 0 },
  { name: 'Carpenter Hall', model: 'models/landmarks/carpenter_hall.glb', x: 675.32, z: 116.69, rotationDegrees: 0 },
  { name: 'Chinook Student Center', model: 'models/landmarks/chinook_student_center.glb', x: 913.27, z: -194, rotationDegrees: 0 },
  { name: 'Information Technology Building', model: 'models/landmarks/information_technology_building.glb', x: 1305.96, z: 5.64, rotationDegrees: 0 },
  { name: 'Lighty Student Services', model: 'models/landmarks/lighty_student_services.glb', x: 1477.53, z: 61.82, rotationDegrees: 0 },
  { name: 'Goertzen Hall', model: 'models/landmarks/goertzen_hall.glb', x: 770.87, z: 24.07, rotationDegrees: 0 },
  { name: 'Jackson Hall', model: 'models/landmarks/jackson_hall.glb', x: 825.89, z: 19.35, rotationDegrees: 0 },
  { name: 'Avery Hall', model: 'models/landmarks/avery_hall.glb', x: 882.16, z: -92.41, rotationDegrees: 0 },
  { name: 'Troy Hall', model: 'models/landmarks/troy_hall.glb', x: 1101.57, z: 195.4, rotationDegrees: 0 },
  { name: 'Fulmer Hall', model: 'models/landmarks/fulmer_hall.glb', x: 989.18, z: 190.4, rotationDegrees: 0 },
  { name: 'Eastlick Hall', model: 'models/landmarks/eastlick_hall.glb', x: 822.91, z: 122.71, rotationDegrees: 0 },
  { name: 'McEachern North', model: 'models/landmarks/mceachern_north.glb', x: 1114.87, z: 444.69, rotationDegrees: 0 },
  { name: 'Waller Hall', model: 'models/landmarks/waller_hall.glb', x: 922.13, z: 329.35, rotationDegrees: 0 },
  { name: 'McCroskey Hall', model: 'models/landmarks/mccroskey_hall.glb', x: 784.07, z: -102.97, rotationDegrees: 0 },
  { name: 'Lewis Alumni Centre', model: 'models/landmarks/lewis_alumni_centre.glb', x: 1729.72, z: 33.6, rotationDegrees: 0 },
  { name: 'Elson S. Floyd Cultural Center', model: 'models/landmarks/elson_s_floyd_cultural_center.glb', x: 704.61, z: 446.91, rotationDegrees: 0 },
  { name: 'Bustad Hall', model: 'models/landmarks/bustad_hall.glb', x: 1346.65, z: 258.89, rotationDegrees: 0 },
  { name: 'Fine Arts Building', model: 'models/landmarks/fine_arts_building.glb', x: 1263.91, z: 99.59, rotationDegrees: 0 },
  { name: 'Allen Center for Global Animal Health', model: 'models/landmarks/allen_center.glb', x: 1500.06, z: 446.31, rotationDegrees: 0 },
  { name: 'McCoy', model: 'models/landmarks/mccoy.glb', x: 1267.92, z: 282.7, rotationDegrees: 0 },
  { name: 'VeterinaryTeaching Hospital', model: 'models/landmarks/veterinary_teaching_hospital.glb', x: 1411.49, z: 341.65, rotationDegrees: 0 },
];

const LANDMARK_NAMES = new Set(LANDMARKS.map((l) => l.name));

export function isLandmark(building: MapBuilding): boolean {
  return building.n !== undefined && LANDMARK_NAMES.has(building.n);
}
