import type { MapBuilding } from './data';

export interface Landmark {
  /**
   * Must match the building's name in the map data (`n`). Some names are shared ("Building B"),
   * so the building with this name whose outline centre is nearest `x`, `z` is the one replaced.
   * Left out for a building with no name (most of downtown): then the unnamed building centred
   * at `x`, `z` is the one replaced.
   */
  name?: string;
  /** For a building with no name, what it is, for people reading this table (the map doesn't show it). */
  note?: string;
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
  { name: 'Food Science & Human Nutrition', model: 'models/landmarks/food_science.glb', x: 1631.56, z: -175.27, rotationDegrees: 0 },
  { name: 'Veterinary & Biomedical Research Building', model: 'models/landmarks/vet_biomedical_research.glb', x: 1495.73, z: -205.03, rotationDegrees: 0 },
  { name: 'Engineering Teaching Research Laboratory', model: 'models/landmarks/etrl.glb', x: 556.77, z: 140.3, rotationDegrees: 0 },
  { name: 'L.J. Smith Hall', model: 'models/landmarks/lj_smith_hall.glb', x: 1541.81, z: 176.23, rotationDegrees: 0 },
  { name: 'PACCAR Environmental Technology', model: 'models/landmarks/paccar.glb', x: 1670.95, z: 164.96, rotationDegrees: 0 },
  { name: 'Biotechnology/Life Sciences Building', model: 'models/landmarks/biotech_life_sciences.glb', x: 1466.14, z: -164.81, rotationDegrees: 0 },
  { name: 'Electrical and Mechanical Engineering Building', model: 'models/landmarks/eme.glb', x: 585.95, z: 55.85, rotationDegrees: 0 },
  { name: 'Schweitzer Engineering Hall', model: 'models/landmarks/schweitzer_engineering_hall.glb', x: 668.9, z: 236.18, rotationDegrees: 0 },
  { name: 'Clark Hall', model: 'models/landmarks/clark_hall.glb', x: 1618.33, z: -102.11, rotationDegrees: 0 },
  { name: 'Plant Biosciences Building', model: 'models/landmarks/plant_biosciences.glb', x: 1507.13, z: -139.97, rotationDegrees: 0 },
  { name: 'Animal Disease Biotech Fac.', model: 'models/landmarks/animal_disease_biotech.glb', x: 1419.94, z: 247.02, rotationDegrees: 0 },
  { name: 'Engineering Laboratory', model: 'models/landmarks/engineering_laboratory.glb', x: 501.21, z: 146.41, rotationDegrees: 0 },
  { name: 'Wegner Hall', model: 'models/landmarks/wegner_hall.glb', x: 1196.63, z: 319.78, rotationDegrees: 0 },
  { name: 'Vogel Plant Sciences', model: 'models/landmarks/vogel_plant_sciences.glb', x: 1413.75, z: -51.08, rotationDegrees: 0 },
  { name: 'Albrook Hydraulics Laboratory', model: 'models/landmarks/albrook_hydraulics.glb', x: 480.13, z: -4.56, rotationDegrees: 0 },
  { name: 'Plant Growth Center', model: 'models/landmarks/plant_growth_center.glb', x: 1974.68, z: -109.04, rotationDegrees: 0 },
  { name: 'Agronomy Seed House', model: 'models/landmarks/agronomy_seed_house.glb', x: 1807.39, z: 166.35, rotationDegrees: 0 },
  { name: 'Food Quality Building', model: 'models/landmarks/food_quality_building.glb', x: 1700.19, z: -171.84, rotationDegrees: 0 },
  { name: 'Thermal Fluids Research Lab', model: 'models/landmarks/thermal_fluids_lab.glb', x: 497.83, z: 67.35, rotationDegrees: 0 },
  { name: 'Johnson Hall', model: 'models/landmarks/johnson_hall.glb', x: 1467.72, z: -44.46, rotationDegrees: 0 },
  { name: 'Heald Hall', model: 'models/landmarks/heald_hall.glb', x: 832.73, z: 163.99, rotationDegrees: 0 },
  { name: 'Hulbert Hall', model: 'models/landmarks/hulbert_hall.glb', x: 1666.83, z: -56.7, rotationDegrees: 0 },
  { name: 'Institute for Shock Physics', model: 'models/landmarks/shock_physics.glb', x: 1093.3, z: 255.45, rotationDegrees: 0 },
  { name: 'Animal Science', model: 'models/landmarks/animal_science.glb', x: 1682.6, z: -120.11, rotationDegrees: 0 },
  { name: 'Animal Laboratory', model: 'models/landmarks/animal_laboratory.glb', x: 1677.22, z: -96.84, rotationDegrees: 0 },
  { name: 'Education Addition', model: 'models/landmarks/education_addition.glb', x: 792.94, z: 304.3, rotationDegrees: 0 },
  { name: 'Stauber Raptor Facility', model: 'models/landmarks/stauber_raptor.glb', x: 1568.36, z: 545.46, rotationDegrees: 0 },
  { name: 'Van Doren Hall', model: 'models/landmarks/van_doren_hall.glb', x: 956.65, z: -91.78, rotationDegrees: 0 },
  { name: 'Jewett Observatory', model: 'models/landmarks/jewett_observatory.glb', x: 1790.11, z: 265.08, rotationDegrees: 0 },
  { name: 'Food Services', model: 'models/landmarks/food_services.glb', x: 2285.47, z: 142.52, rotationDegrees: 0 },
  { name: 'McCluskey Services Building Shops', model: 'models/landmarks/mccluskey_shops.glb', x: 2322.6, z: 233.93, rotationDegrees: 0 },
  { name: 'McCluskey Services Building Office', model: 'models/landmarks/mccluskey_office.glb', x: 2258.01, z: 209.22, rotationDegrees: 0 },
  { name: 'Surplus Stores', model: 'models/landmarks/surplus_stores.glb', x: 2364.28, z: 364.63, rotationDegrees: 0 },
  { name: 'Creamery Annex', model: 'models/landmarks/creamery_annex.glb', x: 2337.25, z: 316.18, rotationDegrees: 0 },
  { name: 'Cooper Publications', model: 'models/landmarks/cooper_publications.glb', x: 2013.94, z: 115.31, rotationDegrees: 0 },
  { name: 'WSU Public Safety Building', model: 'models/landmarks/wsu_public_safety.glb', x: 1920.53, z: 192.38, rotationDegrees: 0 },
  { name: 'Washington Grains Plant Growth Facility', model: 'models/landmarks/plant_growth_facility.glb', x: 2017.89, z: -101.27, rotationDegrees: 0 },
  { name: 'Ensminger Pavilion', model: 'models/landmarks/ensminger_pavilion.glb', x: 1609.58, z: 25.69, rotationDegrees: 0 },
  { name: 'Recycling Facility', model: 'models/landmarks/recycling_facility.glb', x: 2407.27, z: 348.92, rotationDegrees: 0 },
  { name: 'Feed Preparation, Mixing and Storage', model: 'models/landmarks/feed_preparation.glb', x: 2443.75, z: 112.9, rotationDegrees: 0 },
  { name: 'Southside Café', model: 'models/landmarks/southside_cafe.glb', x: 1055.26, z: 429.38, rotationDegrees: 0 },
  { name: 'Stephenson Complex', model: 'models/landmarks/stephenson_complex.glb', x: 826.07, z: 545.61, rotationDegrees: 0 },
  { name: 'WSU Child Care Center', model: 'models/landmarks/wsu_child_care_center.glb', x: 1004.21, z: 591.3, rotationDegrees: 0 },
  { name: 'WSU Health & Wellness Services', model: 'models/landmarks/wsu_health_wellness.glb', x: 829.11, z: 408.47, rotationDegrees: 0 },
  { name: 'Residence Life & Housing Services', model: 'models/landmarks/residence_life_housing.glb', x: 1260.06, z: -476.21, rotationDegrees: 0 },
  { name: 'Olympia Avenue Student Housing', model: 'models/landmarks/olympia_avenue_housing.glb', x: 1264.13, z: 416.9, rotationDegrees: 0 },
  { name: 'Outdoor Recreation Center', model: 'models/landmarks/outdoor_recreation_center.glb', x: 1989.96, z: -725.12, rotationDegrees: 0 },
  { name: 'Chilled Water Plant', model: 'models/landmarks/chilled_water_plant.glb', x: 545.61, z: 247.21, rotationDegrees: 0 },
  { name: 'Transportation Services', model: 'models/landmarks/transportation_services.glb', x: 816.86, z: -289.98, rotationDegrees: 0 },
  { name: 'Commons', model: 'models/landmarks/wsu_commons.glb', x: 731.43, z: 303.45, rotationDegrees: 0 },
  { name: 'McEachern South', model: 'models/landmarks/mceachern_south.glb', x: 1075.25, z: 479.2, rotationDegrees: 0 },
  { name: 'Math Learning Annex', model: 'models/landmarks/math_learning_annex.glb', x: 767.97, z: 159.73, rotationDegrees: 0 },
  { name: 'Hydrotherapy Facility', model: 'models/landmarks/hydrotherapy_facility.glb', x: 1230.25, z: -198.4, rotationDegrees: 0 },
  { name: 'Brelsford WSU Visitor Center', model: 'models/landmarks/brelsford_visitor_center.glb', x: 187.69, z: 127.36, rotationDegrees: 0 },
  { name: 'Heald-Abelson Walkway', model: 'models/landmarks/heald_abelson_walkway.glb', x: 862.4, z: 159.93, rotationDegrees: 0 },
  { name: 'Walmart Supercenter', model: 'models/landmarks/walmart_supercenter.glb', x: 134.29, z: 2112.96, rotationDegrees: 0 },
  { name: 'Safeway', model: 'models/landmarks/safeway.glb', x: -62.13, z: 1669.59, rotationDegrees: 0 },
  { name: 'Rosauers', model: 'models/landmarks/rosauers.glb', x: 221.24, z: -930.3, rotationDegrees: 0 },
  { name: 'Village Centre Cinemas', model: 'models/landmarks/village_centre_cinemas.glb', x: 981.26, z: 2066.04, rotationDegrees: 0 },
  { name: 'Planet Fitness', model: 'models/landmarks/planet_fitness.glb', x: -278.83, z: 1958.42, rotationDegrees: 0 },
  { name: 'South Fork Public House', model: 'models/landmarks/south_fork_public_house.glb', x: -269.98, z: 1930.42, rotationDegrees: 0 },
  { name: 'Les Schwab Tire Center', model: 'models/landmarks/les_schwab_tire_center.glb', x: -325.79, z: 1695.6, rotationDegrees: 0 },
  { name: 'U.S. Bank', model: 'models/landmarks/us_bank.glb', x: -199.41, z: 183.82, rotationDegrees: 0 },
  { name: 'Gesa Credit Union', model: 'models/landmarks/gesa_credit_union.glb', x: 858.87, z: 1709.61, rotationDegrees: 0 },
  { name: 'Birch & Barley', model: 'models/landmarks/birch_and_barley.glb', x: 1026.83, z: 1225.05, rotationDegrees: 0 },
  { name: 'Zeppoz', model: 'models/landmarks/zeppoz.glb', x: 382.21, z: 1859.3, rotationDegrees: 0 },
  { name: 'Residence Inn', model: 'models/landmarks/residence_inn.glb', x: 1979.98, z: -873.66, rotationDegrees: 0 },
  { name: 'Quality Inn', model: 'models/landmarks/quality_inn.glb', x: 1039.15, z: 1151.41, rotationDegrees: 0 },
  { name: 'Courtyard', model: 'models/landmarks/courtyard.glb', x: 2041.52, z: -987.89, rotationDegrees: 0 },
  { name: 'Nendels Inn', model: 'models/landmarks/nendels_inn.glb', x: 580.3, z: 473.23, rotationDegrees: 0 },
  { name: 'Pullman Garden Inn', model: 'models/landmarks/pullman_garden_inn.glb', x: 591.17, z: 444.75, rotationDegrees: 0 },
  { name: 'Cougar Land Motel', model: 'models/landmarks/cougar_land_motel.glb', x: -419.1, z: 77.34, rotationDegrees: 0 },
  { name: 'Chevrolet', model: 'models/landmarks/chevrolet.glb', x: -249.46, z: 1662.49, rotationDegrees: 0 },
  { name: 'Wysup Chrysler Jeep Dodge', model: 'models/landmarks/wysup_chrysler.glb', x: -644.41, z: 1184.39, rotationDegrees: 0 },
  { name: 'Jess Ford', model: 'models/landmarks/jess_ford.glb', x: -1798.38, z: 2329.07, rotationDegrees: 0 },
  { name: 'SEL Manufacturing Facility', model: 'models/landmarks/sel_manufacturing_facility.glb', x: 1225.65, z: -2147.13, rotationDegrees: 0 },
  { name: 'SDAC', model: 'models/landmarks/sdac.glb', x: 1243.25, z: -1968.27, rotationDegrees: 0 },
  { name: 'Solution Delivery Center', model: 'models/landmarks/solution_delivery_center.glb', x: 1004.72, z: -2195.3, rotationDegrees: 0 },
  { name: 'SEL 2390', model: 'models/landmarks/sel_2390.glb', x: 912.53, z: -2164.05, rotationDegrees: 0 },
  { name: 'SEL 2350', model: 'models/landmarks/sel_2350.glb', x: 770.56, z: -2117.84, rotationDegrees: 0 },
  { name: 'SEL University', model: 'models/landmarks/sel_university.glb', x: 712.78, z: -2145.42, rotationDegrees: 0 },
  { name: 'One Building', model: 'models/landmarks/one_building.glb', x: 688.88, z: -1909.78, rotationDegrees: 0 },
  { name: 'SEL Event Center', model: 'models/landmarks/sel_event_center.glb', x: 750.48, z: -1815.87, rotationDegrees: 0 },
  { name: 'Zocholl Building', model: 'models/landmarks/zocholl_building.glb', x: 804.7, z: -1692.38, rotationDegrees: 0 },
  { name: 'Zocholl 2 Building', model: 'models/landmarks/zocholl_2_building.glb', x: 886.94, z: -1722.28, rotationDegrees: 0 },
  { name: 'SEL 2535', model: 'models/landmarks/sel_2535.glb', x: 1235.84, z: -2412.4, rotationDegrees: 0 },
  { name: 'SEL 2545', model: 'models/landmarks/sel_2545.glb', x: 1311.82, z: -2408.25, rotationDegrees: 0 },
  { name: 'SEL Family Center', model: 'models/landmarks/sel_family_center.glb', x: 1445.76, z: -2305.12, rotationDegrees: 0 },
  { name: 'Alpha Chi Omega', model: 'models/landmarks/alpha_chi_omega.glb', x: 502.01, z: -271.95, rotationDegrees: 0 },
  { name: 'Pi Kappa Alpha', model: 'models/landmarks/pi_kappa_alpha.glb', x: 587.76, z: -469.93, rotationDegrees: 0 },
  { name: 'Phi Delta Theta', model: 'models/landmarks/phi_delta_theta.glb', x: 370.25, z: -356.34, rotationDegrees: 0 },
  { name: 'Phi Sigma Kappa', model: 'models/landmarks/phi_sigma_kappa.glb', x: 504.89, z: -453.9, rotationDegrees: 0 },
  { name: 'Pi Kappa Phi', model: 'models/landmarks/pi_kappa_phi.glb', x: 404.48, z: -332.66, rotationDegrees: 0 },
  { name: 'Kappa Alpha Theta', model: 'models/landmarks/kappa_alpha_theta.glb', x: 570.34, z: -392.16, rotationDegrees: 0 },
  { name: 'Gamma Phi Beta', model: 'models/landmarks/gamma_phi_beta.glb', x: 437, z: -260.1, rotationDegrees: 0 },
  { name: 'Sigma Alpha Epsilon', model: 'models/landmarks/sigma_alpha_epsilon.glb', x: 672.4, z: -382.97, rotationDegrees: 0 },
  { name: 'Acacia', model: 'models/landmarks/acacia.glb', x: 562.7, z: -313.2, rotationDegrees: 0 },
  { name: 'Alpha Delta Pi', model: 'models/landmarks/alpha_delta_pi.glb', x: 593.73, z: -208.19, rotationDegrees: 0 },
  { name: 'Sigma Chi', model: 'models/landmarks/sigma_chi.glb', x: 613.65, z: -459, rotationDegrees: 0 },
  { name: 'Phi Kappa Sigma', model: 'models/landmarks/phi_kappa_sigma.glb', x: 274.34, z: -470.29, rotationDegrees: 0 },
  { name: 'Delta Delta Delta', model: 'models/landmarks/delta_delta_delta.glb', x: 641.43, z: -309.05, rotationDegrees: 0 },
  { name: 'Alpha Omicron Pi', model: 'models/landmarks/alpha_omicron_pi.glb', x: 640.13, z: -152, rotationDegrees: 0 },
  { name: 'Chi Omega', model: 'models/landmarks/chi_omega.glb', x: 731.95, z: -254.21, rotationDegrees: 0 },
  { name: 'Kappa Kappa Gamma', model: 'models/landmarks/kappa_kappa_gamma.glb', x: 615.04, z: -163.68, rotationDegrees: 0 },
  { name: 'Alpha Gamma Delta', model: 'models/landmarks/alpha_gamma_delta.glb', x: 729.03, z: -406.67, rotationDegrees: 0 },
  { name: 'Delta Tau Delta', model: 'models/landmarks/delta_tau_delta.glb', x: 523.65, z: -202.32, rotationDegrees: 0 },
  { name: 'Pi Beta Phi', model: 'models/landmarks/pi_beta_phi.glb', x: 671.93, z: -193.04, rotationDegrees: 0 },
  { name: 'Alpha Phi', model: 'models/landmarks/alpha_phi.glb', x: 681.45, z: -443.77, rotationDegrees: 0 },
  { name: 'Kappa Delta', model: 'models/landmarks/kappa_delta.glb', x: 439.43, z: -379.17, rotationDegrees: 0 },
  { name: 'Sigma Phi Epsilon', model: 'models/landmarks/sigma_phi_epsilon.glb', x: 512.47, z: -334.43, rotationDegrees: 0 },
  { name: 'Theta Xi', model: 'models/landmarks/theta_xi.glb', x: 319.89, z: -384.11, rotationDegrees: 0 },
  { name: 'Theta Chi', model: 'models/landmarks/theta_chi.glb', x: 760, z: -377.06, rotationDegrees: 0 },
  { name: 'Delta Gamma', model: 'models/landmarks/delta_gamma.glb', x: 555.16, z: -210.63, rotationDegrees: 0 },
  { name: 'Lamda Chi Alpha', model: 'models/landmarks/lamda_chi_alpha.glb', x: 753.15, z: -297.55, rotationDegrees: 0 },
  { name: 'Tau Kappa Epsilon', model: 'models/landmarks/tau_kappa_epsilon.glb', x: 394.48, z: -403.8, rotationDegrees: 0 },
  { name: 'Sigma Kappa', model: 'models/landmarks/sigma_kappa.glb', x: 556.17, z: -171.98, rotationDegrees: 0 },
  { name: 'Sigma Nu', model: 'models/landmarks/sigma_nu.glb', x: 482.36, z: -240.77, rotationDegrees: 0 },
  { name: 'Delta Sigma Phi', model: 'models/landmarks/delta_sigma_phi.glb', x: 408.56, z: -101.46, rotationDegrees: 0 },
  { name: 'Phi Gamma Delta', model: 'models/landmarks/phi_gamma_delta.glb', x: 420.5, z: -431.35, rotationDegrees: 0 },
  { name: 'Alpha Gamma Rho', model: 'models/landmarks/alpha_gamma_rho.glb', x: 615.72, z: -257.07, rotationDegrees: 0 },
  { name: 'Beta Theta Pi', model: 'models/landmarks/beta_theta_pi.glb', x: 670.94, z: -252.54, rotationDegrees: 0 },
  { name: 'Sigma Pi', model: 'models/landmarks/sigma_pi.glb', x: 568.05, z: -448.58, rotationDegrees: 0 },
  { name: 'Phi Kappa Tau', model: 'models/landmarks/phi_kappa_tau.glb', x: 599.7, z: -399.05, rotationDegrees: 0 },
  { name: 'Triangle Fratenity', model: 'models/landmarks/triangle_fratenity.glb', x: 565.42, z: -258.9, rotationDegrees: 0 },
  { name: 'Regency Pullman', model: 'models/landmarks/regency_pullman.glb', x: -1905.09, z: 1064.29, rotationDegrees: 0 },
  { name: 'Kamiak Elementary School', model: 'models/landmarks/kamiak_elementary_school.glb', x: -1368.34, z: -1997.77, rotationDegrees: 0 },
  { name: 'Muse on Main', model: 'models/landmarks/muse_on_main.glb', x: -102.38, z: 217.99, rotationDegrees: 0 },
  { name: 'Meter Group', model: 'models/landmarks/meter_group.glb', x: 830.5, z: -2244.72, rotationDegrees: 0 },
  { name: "Brian's Body Shop", model: 'models/landmarks/brians_body_shop.glb', x: -1662.75, z: 2209.75, rotationDegrees: 0 },
  { name: 'Pullman School District 267', model: 'models/landmarks/pullman_school_district_267.glb', x: -303.32, z: 713.52, rotationDegrees: 0 },
  { name: 'Schweitzer Wellbeing Center', model: 'models/landmarks/schweitzer_wellbeing_center.glb', x: -389.02, z: -1583.43, rotationDegrees: 0 },
  { name: 'The Learning Center, Inc.', model: 'models/landmarks/the_learning_center.glb', x: -435.33, z: -24.07, rotationDegrees: 0 },
  { name: 'Palouse Discovery Science Center', model: 'models/landmarks/palouse_discovery_science_center.glb', x: 939.75, z: -2302.4, rotationDegrees: 0 },
  { name: 'UPS Customer Center', model: 'models/landmarks/ups_customer_center.glb', x: -83.4, z: -410.35, rotationDegrees: 0 },
  { name: 'Crimson & Gray', model: 'models/landmarks/crimson_and_gray.glb', x: 889.08, z: 1801.9, rotationDegrees: 0 },
  { name: 'Adams Mall', model: 'models/landmarks/adams_mall.glb', x: 490.45, z: -359.19, rotationDegrees: 0 },
  { name: 'Town Centre', model: 'models/landmarks/town_centre.glb', x: -243.3, z: 184.2, rotationDegrees: 0 },
  { name: 'Community Action Center', model: 'models/landmarks/community_action_center.glb', x: -209.81, z: 2083.93, rotationDegrees: 0 },
  { name: 'Early Learning Services', model: 'models/landmarks/early_learning_services.glb', x: -509.05, z: 34.25, rotationDegrees: 0 },
];

/** How far a landmark's x and z may be from its building's outline centre, in meters. */
export const LANDMARK_MATCH_DISTANCE = 1;

/**
 * Which building each landmark replaces, in `LANDMARKS` order: the one with the landmark's name
 * (or with no name, if the landmark has none) whose outline centre is within
 * `LANDMARK_MATCH_DISTANCE` of its x and z, or -1 if none is (renamed or reshaped in the map
 * data, so the plain block stays).
 */
export function landmarkBuildings(buildings: MapBuilding[], landmarks: Landmark[] = LANDMARKS): number[] {
  const byName = new Map<string, number[]>();
  // Buildings with no name are filed together under '', told apart by where they stand.
  buildings.forEach((b, i) => {
    const name = b.n ?? '';
    byName.set(name, [...(byName.get(name) ?? []), i]);
  });
  return landmarks.map((landmark) => {
    let best = -1, bestDistance = LANDMARK_MATCH_DISTANCE;
    for (const i of byName.get(landmark.name ?? '') ?? []) {
      const [x, z] = outlineCentre(buildings[i].p);
      const distance = Math.hypot(x - landmark.x, z - landmark.z);
      if (distance <= bestDistance) [best, bestDistance] = [i, distance];
    }
    return best;
  });
}

/** The average of an outline's corners, leaving out a repeated closing point (as tools/landmark-footprint.mjs does). */
export function outlineCentre(outline: number[]): [number, number] {
  let count = outline.length / 2;
  if (count > 1 && outline[0] === outline[outline.length - 2] && outline[1] === outline[outline.length - 1]) count--;
  let x = 0, z = 0;
  for (let i = 0; i < count; i++) { x += outline[i * 2]; z += outline[i * 2 + 1]; }
  return [x / count, z / count];
}
