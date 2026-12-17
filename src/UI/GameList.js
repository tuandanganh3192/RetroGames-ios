var NESGameList = [
    // 9 ô đầu = 3 hàng đầu lưới dọc, xếp tay (anh 07/12): hàng 1 bộ Super Mario Bros. 1-3, hàng 2 Super Mario World
    // + 2 game lẻ phổ biến (Tetris, Battle City), hàng 3 ba game Contra. Phần sau giữ thứ tự ban đầu; game cùng series
    // đứng liền nhau ở vị trí game sớm nhất của series, trong series theo số / năm (cả 5 tab, anh 07/12).
    {
        res: "res/icon_game/Super Mario Bros (E).webp",
        name: "Super Mario Bros.",
        path: "Super Mario Bros (E)",
        type: "nes",
        banner: "res/icon_game/banner/nes_super_mario_bros.webp"
    },
    {
        res: "res/icon_game/Super_mario_brothers2.webp",
        name: "Super Mario Bros. 2",
        path: "Super_mario_brothers2",
        type: "nes",
        banner: "res/icon_game/banner/nes_super_mario_bros_2.webp"
    },
    {
        res: "res/icon_game/Super_mario_brothers3.webp",
        name: "Super Mario Bros. 3",
        path: "Super_mario_brothers3",
        type: "nes",
        banner: "res/icon_game/banner/nes_super_mario_bros_3.webp"
    },
    {res: "res/icon_game/Super Mario World.webp", name: "Super Mario World", path: "Super Mario World", type: "nes", banner: "res/icon_game/banner/nes_super_mario_world.webp"},
    {res: "res/icon_game/Tetris (U) [!].webp", name: "Tetris", path: "Tetris (U) [!]", type: "nes", banner: "res/icon_game/banner/nes_tetris.webp"},
    {res: "res/icon_game/Battle City (J).webp", name: "Battle City", path: "Battle City (J)", type: "nes", banner: "res/icon_game/banner/nes_battle_city.webp"},
    {res: "res/icon_game/Contra (KC).webp", name: "Contra", path: "Contra (KC)", type: "nes", banner: "res/icon_game/banner/nes_contra.webp"},
    {res: "res/icon_game/Contra Force (U) [p1].webp", name: "Contra Force", path: "Contra Force (U) [p1]", type: "nes", banner: "res/icon_game/banner/nes_contra_force.webp"},
    {res: "res/icon_game/Super C (U).webp", name: "Super C", path: "Super C (U)", type: "nes", banner: "res/icon_game/banner/nes_super_c.webp"},
    {res: "res/icon_game/Kage (J).webp", name: "Kage", path: "Kage (J)", type: "nes", banner: "res/icon_game/banner/nes_kage.webp"},
    {res: "res/icon_game/Kung Fu (U).webp", name: "Kung-Fu", path: "Kung Fu (U)", type: "nes", banner: "res/icon_game/banner/nes_kung_fu.webp"},
    {
        res: "res/icon_game/Yie Ar Kung-Fu (J) (V1.4).webp",
        name: "Yie Ar Kung-Fu",
        path: "Yie Ar Kung-Fu (J) (V1.4)",
        type: "nes",
        banner: "res/icon_game/banner/nes_yie_ar_kung_fu.webp"
    },
    {
        res: "res/icon_game/Adventure Island Classic.webp",
        name: "Adventure Island 1",
        path: "Adventure Island Classic",
        type: "nes",
        banner: "res/icon_game/banner/nes_adventure_island_1.webp"
    },
    {res: "res/icon_game/Adventure_island2.webp", name: "Adventure Island 2", path: "Adventure_island2", type: "nes", banner: "res/icon_game/banner/nes_adventure_island_2.webp"},
    {res: "res/icon_game/Adventure_island3.webp", name: "Adventure Island 3", path: "Adventure_island3", type: "nes", banner: "res/icon_game/banner/nes_adventure_island_3.webp"},
    {res: "res/icon_game/zelda.webp", name: "The Legend of Zelda", path: "zelda", type: "nes", banner: "res/icon_game/banner/nes_the_legend_of_zelda.webp"},
    {
        res: "res/icon_game/Zelda 2 - The Adventure of Link (U).webp",
        name: "Zelda 2",
        path: "Zelda 2 - The Adventure of Link (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_zelda_2.webp"
    },
    {res: "res/icon_game/Mega Man (E) [!].webp", name: "Mega Man", path: "Mega Man (E) [!]", type: "nes", banner: "res/icon_game/banner/nes_mega_man.webp"},
    {res: "res/icon_game/Mega Man 2 (E) [!].webp", name: "Mega Man 2", path: "Mega Man 2 (E) [!]", type: "nes", banner: "res/icon_game/banner/nes_mega_man_2.webp"},
    {res: "res/icon_game/Mega Man 3 (U) [!].webp", name: "Mega Man 3", path: "Mega Man 3 (U) [!]", type: "nes", banner: "res/icon_game/banner/nes_mega_man_3.webp"},
    {res: "res/icon_game/Mega Man 4 (U).webp", name: "Mega Man 4", path: "Mega Man 4 (U)", type: "nes", banner: "res/icon_game/banner/nes_mega_man_4.webp"},
    {res: "res/icon_game/Guerrilla_War_(U).webp", name: "Guerrilla War", path: "Guerrilla_War_(U)", type: "nes", banner: "res/icon_game/banner/nes_guerrilla_war.webp"},
    {
        res: "res/icon_game/Donkey Kong Classics (U).webp",
        name: "Donkey Kong Classics",
        path: "Donkey Kong Classics (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_donkey_kong_classics.webp"
    },
    {res: "res/icon_game/Jackal (U).webp", name: "Jackal", path: "Jackal (U)", type: "nes", banner: "res/icon_game/banner/nes_jackal.webp"},
    {res: "res/icon_game/Bomberman (U).webp", name: "Bomber Man", path: "Bomberman (U)", type: "nes", banner: "res/icon_game/banner/nes_bomber_man.webp"},
    {res: "res/icon_game/Bomberman 2 (U).webp", name: "Bomber Man 2", path: "Bomberman 2 (U)", type: "nes", banner: "res/icon_game/banner/nes_bomber_man_2.webp"},
    {
        res: "res/icon_game/Legend of Kage, The (U).webp",
        name: "The Legend of Kage",
        path: "Legend of Kage, The (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_the_legend_of_kage.webp"
    },
    {
        res: "res/icon_game/Circus Charlie (J) [p1].webp",
        name: "Circus Charlie",
        path: "Circus Charlie (J) [p1]",
        type: "nes",
        banner: "res/icon_game/banner/nes_circus_charlie.webp"
    },
    {res: "res/icon_game/Castlevania.webp", name: "Castlevania", path: "Castlevania", type: "nes", banner: "res/icon_game/banner/nes_castlevania.webp"},
    {
        res: "res/icon_game/Castlevania 2 - Simon's Quest (U).webp",
        name: "Castlevania 2",
        path: "Castlevania 2 - Simon's Quest (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_castlevania_2.webp"
    },
    {
        res: "res/icon_game/Legend of Pokemon, The (Hack).webp",
        name: "Pokemon",
        path: "Legend of Pokemon, The (Hack)",
        type: "nes",
        banner: "res/icon_game/banner/nes_pokemon.webp"
    },
    {res: "res/icon_game/Street Fighter 3.webp", name: "Street Fighter 3", path: "Street Fighter 3", type: "nes", banner: "res/icon_game/banner/nes_street_fighter_3.webp"},
    {
        res: "res/icon_game/Street_fighter_2010.webp",
        name: "Street Fighter 2010",
        path: "Street_fighter_2010",
        type: "nes",
        banner: "res/icon_game/banner/nes_street_fighter_2010.webp"
    },
    {res: "res/icon_game/Dr Mario (E).webp", name: "Dr Mario", path: "Dr Mario (E)", type: "nes", banner: "res/icon_game/banner/nes_dr_mario.webp"},
    {res: "res/icon_game/Battletoads (U) [p1].webp", name: "Battletoads", path: "Battletoads (U) [p1]", type: "nes", banner: "res/icon_game/banner/nes_battletoads.webp"},
    {
        res: "res/icon_game/Battletoads Double Dragon (U).webp",
        name: "Battletoads & 2 Dragon",
        path: "Battletoads Double Dragon (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_battletoads_2_dragon.webp"
    },
    {res: "res/icon_game/Top Gun (U).webp", name: "Top Gun", path: "Top Gun (U)", type: "nes", banner: "res/icon_game/banner/nes_top_gun.webp"},
    {res: "res/icon_game/Life_force.webp", name: "Life Force", path: "Life_force", type: "nes", banner: "res/icon_game/banner/nes_life_force.webp"},
    {res: "res/icon_game/Galaga (J) [h1].webp", name: "Galaga", path: "Galaga (J) [h1]", type: "nes", banner: "res/icon_game/banner/nes_galaga.webp"},
    {res: "res/icon_game/Ikari Warriors (E).webp", name: "Ikari Warriors", path: "Ikari Warriors (E)", type: "nes", banner: "res/icon_game/banner/nes_ikari_warriors.webp"},
    {res: "res/icon_game/Spy Hunter (U).webp", name: "Spy Hunter", path: "Spy Hunter (U)", type: "nes", banner: "res/icon_game/banner/nes_spy_hunter.webp"},
    {
        res: "res/icon_game/Journey to Silius (U).webp",
        name: "Journey To Silius",
        path: "Journey to Silius (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_journey_to_silius.webp"
    },
    {
        res: "res/icon_game/Teenage_mutant_ninja_turtles.webp",
        name: "Ninja Turtles 1",
        path: "Teenage_mutant_ninja_turtles",
        type: "nes",
        banner: "res/icon_game/banner/nes_ninja_turtles_1.webp"
    },
    {
        res: "res/icon_game/Teenage Mutant Ninja Turtles 2 (U).webp",
        name: "Ninja Turtles 2",
        path: "Teenage Mutant Ninja Turtles 2 (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_ninja_turtles_2.webp"
    },
    {
        res: "res/icon_game/Teenage Mutant Ninja Turtles 3 (U).webp",
        name: "Ninja Turtles 3",
        path: "Teenage Mutant Ninja Turtles 3 (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_ninja_turtles_3.webp"
    },
    {
        res: "res/icon_game/Teenage Mutant Ninja Turtles Tournament Fighters (U).webp",
        name: "Ninja Turtles Fighters",
        path: "Teenage Mutant Ninja Turtles Tournament Fighters (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_ninja_turtles_fighters.webp"
    },
    {
        res: "res/icon_game/Chip 'n Dale Rescue Rangers (U) [!].webp",
        name: "Chip 'N Dale",
        path: "Chip 'n Dale Rescue Rangers (U) [!]",
        type: "nes",
        banner: "res/icon_game/banner/nes_chip_n_dale.webp"
    },
    {
        res: "res/icon_game/Chip 'n Dale Rescue Rangers 2 (U).webp",
        name: "Chip 'N Dale 2",
        path: "Chip 'n Dale Rescue Rangers 2 (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_chip_n_dale_2.webp"
    },
    {res: "res/icon_game/Snow Bros (U).webp", name: "Snow Bros", path: "Snow Bros (U)", type: "nes", banner: "res/icon_game/banner/nes_snow_bros.webp"},
    {res: "res/icon_game/Astyanax.webp", name: "Astyanax", path: "Astyanax", type: "nes", banner: "res/icon_game/banner/nes_astyanax.webp"},
    {
        res: "res/icon_game/Ghosts'n Goblins (U).webp",
        name: "Ghosts 'n Goblins",
        path: "Ghosts'n Goblins (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_ghosts_n_goblins.webp"
    },
    {res: "res/icon_game/Gargoyle's_quest2.webp", name: "Gargoyle's Quest 2", path: "Gargoyle's_quest2", type: "nes", banner: "res/icon_game/banner/nes_gargoyle_s_quest_2.webp"},
    {res: "res/icon_game/Little Samson (U).webp", name: "Little Samson", path: "Little Samson (U)", type: "nes", banner: "res/icon_game/banner/nes_little_samson.webp"},
    {res: "res/icon_game/little_nemo.webp", name: "Little Nemo", path: "little_nemo", type: "nes", banner: "res/icon_game/banner/nes_little_nemo.webp"},
    {res: "res/icon_game/river_city_ransom.webp", name: "River City Ransom", path: "river_city_ransom", type: "nes", banner: "res/icon_game/banner/nes_river_city_ransom.webp"},
    {res: "res/icon_game/Popeye (JU) (PRG 1) [!].webp", name: "Popeye", path: "Popeye (JU) (PRG 1) [!]", type: "nes", banner: "res/icon_game/banner/nes_popeye.webp"},
    {res: "res/icon_game/1943 (U).webp", name: "1943", path: "1943 (U)", type: "nes", banner: "res/icon_game/banner/nes_1943.webp"},
    {res: "res/icon_game/Pac-Man (U) [!].webp", name: "Pac-Man", path: "Pac-Man (U) [!]", type: "nes", banner: "res/icon_game/banner/nes_pac_man.webp"},
    {
        res: "res/icon_game/Prince of Persia (U).webp",
        name: "Prince of Persia",
        path: "Prince of Persia (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_prince_of_persia.webp"
    },
    {res: "res/icon_game/Aladdin.webp", name: "Aladdin", path: "Aladdin", type: "nes", banner: "res/icon_game/banner/nes_aladdin.webp"},
    {res: "res/icon_game/Super Aladdin.webp", name: "Super Aladdin", path: "Super Aladdin", type: "nes", banner: "res/icon_game/banner/nes_super_aladdin.webp"},
    {res: "res/icon_game/Ninja_gaiden2.webp", name: "Ninja Gaiden 2", path: "Ninja_gaiden2", type: "nes", banner: "res/icon_game/banner/nes_ninja_gaiden_2.webp"},
    {
        res: "res/icon_game/Ninja Gaiden 3 - The Ancient Ship of Doom (U).webp",
        name: "Ninja Gaiden 3",
        path: "Ninja Gaiden 3 - The Ancient Ship of Doom (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_ninja_gaiden_3.webp"
    },
    {res: "res/icon_game/Kid_icarus.webp", name: "Kid Icarus", path: "Kid_icarus", type: "nes", banner: "res/icon_game/banner/nes_kid_icarus.webp"},
    {
        res: "res/icon_game/Mike Tyson's Punch-Out!! (U) (PRG 1) [h1].webp",
        name: "Mike Tyson's Punch-Out!!",
        path: "Mike Tyson's Punch-Out!! (U) (PRG 1) [h1]",
        type: "nes",
        banner: "res/icon_game/banner/nes_mike_tyson_s_punch_out.webp"
    },
    {res: "res/icon_game/Ring King (U).webp", name: "Ring King", path: "Ring King (U)", type: "nes", banner: "res/icon_game/banner/nes_ring_king.webp"},
    {res: "res/icon_game/Baseball Stars (U).webp", name: "Baseball Stars", path: "Baseball Stars (U)", type: "nes", banner: "res/icon_game/banner/nes_baseball_stars.webp"},
    {res: "res/icon_game/blades_of_steel.webp", name: "Blades Of Steel", path: "blades_of_steel", type: "nes", banner: "res/icon_game/banner/nes_blades_of_steel.webp"},
    {res: "res/icon_game/Tecmo_super_bowl.webp", name: "Tecmo Super Bowl", path: "Tecmo_super_bowl", type: "nes", banner: "res/icon_game/banner/nes_tecmo_super_bowl.webp"},
    {res: "res/icon_game/Ice Hockey (U).webp", name: "Ice Hockey", path: "Ice Hockey (U)", type: "nes", banner: "res/icon_game/banner/nes_ice_hockey.webp"},
    {
        res: "res/icon_game/Captain Tsubasa (J) [T-Eng].webp",
        name: "Captain Tsubasa",
        path: "Captain Tsubasa (J) [T-Eng]",
        type: "nes",
        banner: "res/icon_game/banner/nes_captain_tsubasa.webp"
    },
    {res: "res/icon_game/Goonies 2, The (U).webp", name: "The Goonies 2", path: "Goonies 2, The (U)", type: "nes", banner: "res/icon_game/banner/nes_the_goonies_2.webp"},
    {
        res: "res/icon_game/Snake Rattle'n Roll (U).webp",
        name: "Snake Rattle & Roll",
        path: "Snake Rattle'n Roll (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_snake_rattle_roll.webp"
    },
    {res: "res/icon_game/Bubble Bobble (U).webp", name: "Bubble Bobble", path: "Bubble Bobble (U)", type: "nes", banner: "res/icon_game/banner/nes_bubble_bobble.webp"},
    {res: "res/icon_game/Crystalis (U).webp", name: "Crystalis", path: "Crystalis (U)", type: "nes", banner: "res/icon_game/banner/nes_crystalis.webp"},
    {res: "res/icon_game/Duck Tales (U).webp", name: "Duck Tales", path: "Duck Tales (U)", type: "nes", banner: "res/icon_game/banner/nes_duck_tales.webp"},
    {res: "res/icon_game/Balloon Fight (E).webp", name: "Balloon Fight", path: "Balloon Fight (E)", type: "nes", banner: "res/icon_game/banner/nes_balloon_fight.webp"},
    {res: "res/icon_game/Double Dragon (U).webp", name: "Double Dragon", path: "Double Dragon (U)", type: "nes", banner: "res/icon_game/banner/nes_double_dragon.webp"},
    {res: "res/icon_game/Double_dragon2.webp", name: "Double Dragon 2", path: "Double_dragon2", type: "nes", banner: "res/icon_game/banner/nes_double_dragon_2.webp"},
    {res: "res/icon_game/Double_dragon3.webp", name: "Double Dragon 3", path: "Double_dragon3", type: "nes", banner: "res/icon_game/banner/nes_double_dragon_3.webp"},
    {res: "res/icon_game/Excitebike (E).webp", name: "Excite Bike", path: "Excitebike (E)", type: "nes", banner: "res/icon_game/banner/nes_excite_bike.webp"},
    {res: "res/icon_game/final_fantasy.webp", name: "Final Fantasy", path: "final_fantasy", type: "nes", banner: "res/icon_game/banner/nes_final_fantasy.webp"},
    {res: "res/icon_game/Ice Climber (U).webp", name: "Ice Climber", path: "Ice Climber (U)", type: "nes", banner: "res/icon_game/banner/nes_ice_climber.webp"},
    {res: "res/icon_game/Kid_niki.webp", name: "Kid Niki", path: "Kid_niki", type: "nes", banner: "res/icon_game/banner/nes_kid_niki.webp"},
    {res: "res/icon_game/Kirby's_adventure.webp", name: "Kirby's Adventure", path: "Kirby's_adventure", type: "nes", banner: "res/icon_game/banner/nes_kirby_s_adventure.webp"},
    {res: "res/icon_game/Lode Runner (J) [p1].webp", name: "Lode Runner", path: "Lode Runner (J) [p1]", type: "nes", banner: "res/icon_game/banner/nes_lode_runner.webp"},
    {res: "res/icon_game/metal gear.webp", name: "Metal Gear", path: "metal gear", type: "nes", banner: "res/icon_game/banner/nes_metal_gear.webp"},
    {res: "res/icon_game/Metal Storm (U).webp", name: "Metal Storm", path: "Metal Storm (U)", type: "nes", banner: "res/icon_game/banner/nes_metal_storm.webp"},
    {
        res: "res/icon_game/Terminator 2 - Judgement Day (U).webp",
        name: "Terminator 2-Judgement Day",
        path: "Terminator 2 - Judgement Day (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_terminator_2_judgement_day.webp"
    },
    {
        res: "res/icon_game/Transformers - Comvoy no Nazo [p1].webp",
        name: "Transformers",
        path: "Transformers - Comvoy no Nazo [p1]",
        type: "nes",
        banner: "res/icon_game/banner/nes_transformers.webp"
    },
    {res: "res/icon_game/metroid.webp", name: "Metroid", path: "metroid", type: "nes", banner: "res/icon_game/banner/nes_metroid.webp"},
    {res: "res/icon_game/Power Blade (U) [!].webp", name: "Power Blade", path: "Power Blade (U) [!]", type: "nes", banner: "res/icon_game/banner/nes_power_blade.webp"},
    {
        res: "res/icon_game/Batman - Return of the Joker (U).webp",
        name: "Batman",
        path: "Batman - Return of the Joker (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_batman.webp"
    },
    {res: "res/icon_game/Superman (U).webp", name: "Superman", path: "Superman (U)", type: "nes", banner: "res/icon_game/banner/nes_superman.webp"},
    {res: "res/icon_game/Rygar.webp", name: "Rygar", path: "Rygar", type: "nes", banner: "res/icon_game/banner/nes_rygar.webp"},
    {res: "res/icon_game/Rush'n Attack (U).webp", name: "Rush n Attack", path: "Rush'n Attack (U)", type: "nes", banner: "res/icon_game/banner/nes_rush_n_attack.webp"},
    {
        res: "res/icon_game/Tom & Jerry (and Tuffy) (U).webp",
        name: "Tom & Jerry",
        path: "Tom & Jerry (and Tuffy) (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_tom_jerry.webp"
    },
    {res: "res/icon_game/Fester's Quest (U).webp", name: "Fester Quest", path: "Fester's Quest (U)", type: "nes", banner: "res/icon_game/banner/nes_fester_quest.webp"},
    {res: "res/icon_game/Faxanadu.webp", name: "Faxanadu", path: "Faxanadu", type: "nes", banner: "res/icon_game/banner/nes_faxanadu.webp"},
    {res: "res/icon_game/Dragon_warrior3.webp", name: "Dragon Warrior 3", path: "Dragon_warrior3", type: "nes", banner: "res/icon_game/banner/nes_dragon_warrior_3.webp"},
    {res: "res/icon_game/Bionic Commando (U).webp", name: "Bionic Commando", path: "Bionic Commando (U)", type: "nes", banner: "res/icon_game/banner/nes_bionic_commando.webp"},
    {res: "res/icon_game/Blaster Master (U).webp", name: "Blaster Master", path: "Blaster Master (U)", type: "nes", banner: "res/icon_game/banner/nes_blaster_master.webp"},
    {res: "res/icon_game/Bucky O'Hare (U).webp", name: "Bucky O'Hare", path: "Bucky O'Hare (U)", type: "nes", banner: "res/icon_game/banner/nes_bucky_o_hare.webp"},
    {res: "res/icon_game/Jetman.webp", name: "Jetman", path: "Jetman", type: "nes", banner: "res/icon_game/banner/nes_jetman.webp"},
    {res: "res/icon_game/Demon Sword (U).webp", name: "Demon Sword", path: "Demon Sword (U)", type: "nes", banner: "res/icon_game/banner/nes_demon_sword.webp"},
    {res: "res/icon_game/Kickle Cubicle (U).webp", name: "Kickle Cubicle", path: "Kickle Cubicle (U)", type: "nes", banner: "res/icon_game/banner/nes_kickle_cubicle.webp"},
    {
        res: "res/icon_game/Mitsume ga Tooru (J).webp",
        name: "Mitsume ga Tooru",
        path: "Mitsume ga Tooru (J)",
        type: "nes",
        banner: "res/icon_game/banner/nes_mitsume_ga_tooru.webp"
    },
    {res: "res/icon_game/RC Pro-Am (PC10).webp", name: "RC Pro-Am 1", path: "RC Pro-Am (PC10)", type: "nes", banner: "res/icon_game/banner/nes_rc_pro_am_1.webp"},
    {res: "res/icon_game/RC Pro-Am 2 (U).webp", name: "RC Pro-Am 2", path: "RC Pro-Am 2 (U)", type: "nes", banner: "res/icon_game/banner/nes_rc_pro_am_2.webp"},
    {res: "res/icon_game/Skate or Die! (U).webp", name: "Skate or Die!", path: "Skate or Die! (U)", type: "nes", banner: "res/icon_game/banner/nes_skate_or_die.webp"},
    {res: "res/icon_game/Solstice (U).webp", name: "Solstice", path: "Solstice (U)", type: "nes", banner: "res/icon_game/banner/nes_solstice.webp"},
    {
        res: "res/icon_game/adventures_of_Lolo3.webp",
        name: "Adventures Of Lolo 3",
        path: "adventures_of_Lolo3",
        type: "nes",
        banner: "res/icon_game/banner/nes_adventures_of_lolo_3.webp"
    },
    {
        res: "res/icon_game/Wizards & Warriors (U).webp",
        name: "Wizards & Warriors",
        path: "Wizards & Warriors (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_wizards_warriors.webp"
    },
    {
        res: "res/icon_game/Wizards & Warriors 3 (U).webp",
        name: "Wizards & Warriors 3",
        path: "Wizards & Warriors 3 (U)",
        type: "nes",
        banner: "res/icon_game/banner/nes_wizards_warriors_3.webp"
    },
    {res: "res/icon_game/Zombie Nation (U).webp", name: "Zombie Nation", path: "Zombie Nation (U)", type: "nes", banner: "res/icon_game/banner/nes_zombie_nation.webp"},
    {res: "res/icon_game/Section_z.webp", name: "Section Z", path: "Section_z", type: "nes", banner: "res/icon_game/banner/nes_section_z.webp"}
];

// Game các hệ ngoài NES. ROM không nằm trong APK — tải từ R2 khi người dùng bấm.
//
// Trường `path` PHẢI trùng chính xác tên file .zip trên R2: RomDownloader.urlFor
// dựng URL từ nguyên chuỗi này, nên lệch một dấu cách là hỏng lượt tải.
// Không có trường `res` — GUIs.js:243 (`game.res || DEFAULT_ICON_GAME_RES`) tự rơi
// về icon mặc định, và GUIs.js:244-247 vốn đã ép icon mặc định cho mọi game
// không phải type "js".
//
// Đã loại 2 game khỏi thư mục nguồn:
//   Pokemon Jupiter - 6.04 (Ruby Hack) — zip chỉ chứa patch .ips, không có ROM
//   Knuckles Chaotix 32X (A) [!]       — ROM 32X, core genesis_plus_gx không chạy được
var SNESGameList = [
    {res: "res/icon_game/snes/Aero Fighters (U).webp", name: "Aero Fighters", path: "Aero Fighters (U)", type: "snes", banner: "res/icon_game/banner/snes_aero_fighters.webp"},
    {res: "res/icon_game/snes/Aladdin (U) [!].webp", name: "Aladdin", path: "Aladdin (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_aladdin.webp"},
    {res: "res/icon_game/snes/Chrono Trigger (U) [!].webp", name: "Chrono Trigger", path: "Chrono Trigger (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_chrono_trigger.webp"},
    {res: "res/icon_game/snes/Contra III - The Alien Wars (U) [!].webp", name: "Contra III - The Alien Wars", path: "Contra III - The Alien Wars (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_contra_iii_the_alien_wars.webp"},
    {res: "res/icon_game/snes/Donkey Kong Country (U) (V1.2) [!].webp", name: "Donkey Kong Country", path: "Donkey Kong Country (U) (V1.2) [!]", type: "snes", banner: "res/icon_game/banner/snes_donkey_kong_country.webp"},
    {res: "res/icon_game/snes/Donkey Kong Country 2-Diddys Kong Quest(U)1.1[!].webp", name: "Donkey Kong Country 2-Diddys Kong Quest", path: "Donkey Kong Country 2-Diddys Kong Quest(U)1.1[!]", type: "snes", banner: "res/icon_game/banner/snes_donkey_kong_country_2_diddys_kong_quest.webp"},
    {res: "res/icon_game/snes/Donkey Kong Country 3-Dixie K Double Trouble(U)[!].webp", name: "Donkey Kong Country 3-Dixie K Double Trouble", path: "Donkey Kong Country 3-Dixie K Double Trouble(U)[!]", type: "snes", banner: "res/icon_game/banner/snes_donkey_kong_country_3_dixie_k_double_trouble.webp"},
    {res: "res/icon_game/snes/Dixie Kong's Double Trouble (U).webp", name: "Dixie Kong's Double Trouble", path: "Dixie Kong's Double Trouble (U)", type: "snes", banner: "res/icon_game/banner/snes_dixie_kong_s_double_trouble.webp"},
    {res: "res/icon_game/snes/Super Donkey Kong 3 (V1.0) (J).webp", name: "Super Donkey Kong 3", path: "Super Donkey Kong 3 (V1.0) (J)", type: "snes", banner: "res/icon_game/banner/snes_super_donkey_kong_3.webp"},
    {res: "res/icon_game/snes/Dragon Ball Z - Super Butoden (F).webp", name: "Dragon Ball Z - Super Butoden", path: "Dragon Ball Z - Super Butoden (F)", type: "snes", banner: "res/icon_game/banner/snes_dragon_ball_z_super_butoden.webp"},
    {res: "res/icon_game/snes/Dragon Ball Z - Ultime Menace (F).webp", name: "Dragon Ball Z - Ultime Menace", path: "Dragon Ball Z - Ultime Menace (F)", type: "snes", banner: "res/icon_game/banner/snes_dragon_ball_z_ultime_menace.webp"},
    {res: "res/icon_game/snes/Earthbound (U).webp", name: "Earthbound", path: "Earthbound (U)", type: "snes", banner: "res/icon_game/banner/snes_earthbound.webp"},
    {res: "res/icon_game/snes/Final Fantasy 3 (V1.1) (U) [!].webp", name: "Final Fantasy 3", path: "Final Fantasy 3 (V1.1) (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_final_fantasy_3.webp"},
    {res: "res/icon_game/snes/Final Fight 3 (U).webp", name: "Final Fight 3", path: "Final Fight 3 (U)", type: "snes", banner: "res/icon_game/banner/snes_final_fight_3.webp"},
    {res: "res/icon_game/snes/Goof Troop (U) [!].webp", name: "Goof Troop", path: "Goof Troop (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_goof_troop.webp"},
    {res: "res/icon_game/snes/International Superstar Soccer (U) [!].webp", name: "International Superstar Soccer", path: "International Superstar Soccer (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_international_superstar_soccer.webp"},
    {res: "res/icon_game/snes/Superstar Soccer 2 - Ronaldinho 97 (U) [p1][!].webp", name: "Superstar Soccer 2 - Ronaldinho 97", path: "Superstar Soccer 2 - Ronaldinho 97 (U) [p1][!]", type: "snes", banner: "res/icon_game/banner/snes_superstar_soccer_2_ronaldinho_97.webp"},
    {res: "res/icon_game/snes/Killer Instinct (U) (V1.1) [!].webp", name: "Killer Instinct", path: "Killer Instinct (U) (V1.1) [!]", type: "snes", banner: "res/icon_game/banner/snes_killer_instinct.webp"},
    {res: "res/icon_game/snes/Kirby Super Star (U) [!].webp", name: "Kirby Super Star", path: "Kirby Super Star (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_kirby_super_star.webp"},
    {res: "res/icon_game/snes/Kirby's Dream Land 3 (U).webp", name: "Kirby's Dream Land 3", path: "Kirby's Dream Land 3 (U)", type: "snes", banner: "res/icon_game/banner/snes_kirby_s_dream_land_3.webp"},
    {res: "res/icon_game/snes/Legend of Zelda, The - A Link to the Past (U) [!].webp", name: "The Legend of Zelda - A Link to the Past", path: "Legend of Zelda, The - A Link to the Past (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_the_legend_of_zelda_a_link_to_the_past.webp"},
    {res: "res/icon_game/snes/Lion King, The (U).webp", name: "The Lion King", path: "Lion King, The (U)", type: "snes", banner: "res/icon_game/banner/snes_the_lion_king.webp"},
    {res: "res/icon_game/snes/Mega Man X (E).webp", name: "Mega Man X", path: "Mega Man X (E)", type: "snes", banner: "res/icon_game/banner/snes_mega_man_x.webp"},
    {res: "res/icon_game/snes/Mega Man X 2 (U).webp", name: "Mega Man X 2", path: "Mega Man X 2 (U)", type: "snes", banner: "res/icon_game/banner/snes_mega_man_x_2.webp"},
    {res: "res/icon_game/snes/Mega Man X 3 (U).webp", name: "Mega Man X 3", path: "Mega Man X 3 (U)", type: "snes", banner: "res/icon_game/banner/snes_mega_man_x_3.webp"},
    {res: "res/icon_game/snes/Mighty Morphin Power Rangers - The Movie (U).webp", name: "Mighty Morphin Power Rangers - The Movie", path: "Mighty Morphin Power Rangers - The Movie (U)", type: "snes", banner: "res/icon_game/banner/snes_mighty_morphin_power_rangers_the_movie.webp"},
    {res: "res/icon_game/snes/Mortal Kombat (U).webp", name: "Mortal Kombat", path: "Mortal Kombat (U)", type: "snes", banner: "res/icon_game/banner/snes_mortal_kombat.webp"},
    {res: "res/icon_game/snes/Mortal Kombat II (U) (V1.1).webp", name: "Mortal Kombat II", path: "Mortal Kombat II (U) (V1.1)", type: "snes", banner: "res/icon_game/banner/snes_mortal_kombat_ii.webp"},
    {res: "res/icon_game/snes/Ultimate Mortal Kombat 3 (U).webp", name: "Ultimate Mortal Kombat 3", path: "Ultimate Mortal Kombat 3 (U)", type: "snes", banner: "res/icon_game/banner/snes_ultimate_mortal_kombat_3.webp"},
    {res: "res/icon_game/snes/Ms. Pac-Man (U).webp", name: "Ms. Pac-Man", path: "Ms. Pac-Man (U)", type: "snes", banner: "res/icon_game/banner/snes_ms_pac_man.webp"},
    {res: "res/icon_game/snes/Sonic the Hedgehog (Unl) [p1].webp", name: "Sonic the Hedgehog", path: "Sonic the Hedgehog (Unl) [p1]", type: "snes", banner: "res/icon_game/banner/snes_sonic_the_hedgehog.webp"},
    {res: "res/icon_game/snes/Spider-Man (U).webp", name: "Spider-Man", path: "Spider-Man (U)", type: "snes", banner: "res/icon_game/banner/snes_spider_man.webp"},
    {res: "res/icon_game/snes/Street Fighter II Turbo (U).webp", name: "Street Fighter II Turbo", path: "Street Fighter II Turbo (U)", type: "snes", banner: "res/icon_game/banner/snes_street_fighter_ii_turbo.webp"},
    {res: "res/icon_game/snes/Super Street Fighter II - The New Challengers (U).webp", name: "Super Street Fighter II - The New Challengers", path: "Super Street Fighter II - The New Challengers (U)", type: "snes", banner: "res/icon_game/banner/snes_super_street_fighter_ii_the_new_challengers.webp"},
    {res: "res/icon_game/snes/Street Fighter Alpha 2 (U) [!].webp", name: "Street Fighter Alpha 2", path: "Street Fighter Alpha 2 (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_street_fighter_alpha_2.webp"},
    {res: "res/icon_game/snes/Sunset Riders (U).webp", name: "Sunset Riders", path: "Sunset Riders (U)", type: "snes", banner: "res/icon_game/banner/snes_sunset_riders.webp"},
    {res: "res/icon_game/snes/Super Bomberman 2 (U) [!].webp", name: "Super Bomberman 2", path: "Super Bomberman 2 (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_bomberman_2.webp"},
    {res: "res/icon_game/snes/Super Bomberman 3 (E).webp", name: "Super Bomberman 3", path: "Super Bomberman 3 (E)", type: "snes", banner: "res/icon_game/banner/snes_super_bomberman_3.webp"},
    {res: "res/icon_game/snes/Super Bomberman 4 (J).webp", name: "Super Bomberman 4", path: "Super Bomberman 4 (J)", type: "snes", banner: "res/icon_game/banner/snes_super_bomberman_4.webp"},
    {res: "res/icon_game/snes/Super Bomberman 5 (J).webp", name: "Super Bomberman 5", path: "Super Bomberman 5 (J)", type: "snes", banner: "res/icon_game/banner/snes_super_bomberman_5.webp"},
    {res: "res/icon_game/snes/Super Mario World (U) [!].webp", name: "Super Mario World", path: "Super Mario World (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_mario_world.webp"},
    {res: "res/icon_game/snes/Super Mario Kart (U) [!].webp", name: "Super Mario Kart", path: "Super Mario Kart (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_mario_kart.webp"},
    {res: "res/icon_game/snes/Super Mario All-Stars (U) [!].webp", name: "Super Mario All-Stars", path: "Super Mario All-Stars (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_mario_all_stars.webp"},
    {res: "res/icon_game/snes/Super Mario All-Stars & World (E) [!].webp", name: "Super Mario All-Stars & World", path: "Super Mario All-Stars & World (E) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_mario_all_stars_world.webp"},
    {res: "res/icon_game/snes/Super Mario World 2 - Yoshi's Island (U) (V1.1).webp", name: "Super Mario World 2 - Yoshi's Island", path: "Super Mario World 2 - Yoshi's Island (U) (V1.1)", type: "snes", banner: "res/icon_game/banner/snes_super_mario_world_2_yoshi_s_island.webp"},
    {res: "res/icon_game/snes/Super Mario RPG - Legend of the Seven Stars (U) [!].webp", name: "Super Mario RPG - Legend of the Seven Stars", path: "Super Mario RPG - Legend of the Seven Stars (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_mario_rpg_legend_of_the_seven_stars.webp"},
    {res: "res/icon_game/snes/Super Metroid (JU) [!].webp", name: "Super Metroid", path: "Super Metroid (JU) [!]", type: "snes", banner: "res/icon_game/banner/snes_super_metroid.webp"},
    {res: "res/icon_game/snes/Super Punch-Out!! (U).webp", name: "Super Punch-Out!!", path: "Super Punch-Out!! (U)", type: "snes", banner: "res/icon_game/banner/snes_super_punch_out.webp"},
    {res: "res/icon_game/snes/Teenage Mutant Ninja Turtles IV - Turtles in Time (U) [!].webp", name: "Teenage Mutant Ninja Turtles IV - Turtles in Time", path: "Teenage Mutant Ninja Turtles IV - Turtles in Time (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_teenage_mutant_ninja_turtles_iv_turtles_in_time.webp"},
    {res: "res/icon_game/snes/Top Gear (U) [!].webp", name: "Top Gear", path: "Top Gear (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_top_gear.webp"},
    {res: "res/icon_game/snes/Top Gear 2 (U) [!].webp", name: "Top Gear 2", path: "Top Gear 2 (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_top_gear_2.webp"},
    {res: "res/icon_game/snes/Top Gear 3000 (E).webp", name: "Top Gear 3000", path: "Top Gear 3000 (E)", type: "snes", banner: "res/icon_game/banner/snes_top_gear_3000.webp"},
    {res: "res/icon_game/snes/X-Men - Mutant Apocalypse (U).webp", name: "X-Men - Mutant Apocalypse", path: "X-Men - Mutant Apocalypse (U)", type: "snes", banner: "res/icon_game/banner/snes_x_men_mutant_apocalypse.webp"},
    {res: "res/icon_game/snes/Zombies Ate My Neighbors (U) [!].webp", name: "Zombies Ate My Neighbors", path: "Zombies Ate My Neighbors (U) [!]", type: "snes", banner: "res/icon_game/banner/snes_zombies_ate_my_neighbors.webp"}
];

var GBAGameList = [
    {res: "res/icon_game/gba/Advance Rally (J)(Eurasia).webp", name: "Advance Rally", path: "Advance Rally (J)(Eurasia)", type: "gba", banner: "res/icon_game/banner/gba_advance_rally.webp"},
    {res: "res/icon_game/gba/Bomber-Man Max 2 Blue GBA.webp", name: "Bomber-Man Max 2 Blue", path: "Bomber-Man Max 2 Blue GBA", type: "gba", banner: "res/icon_game/banner/gba_bomber_man_max_2_blue.webp"},
    {res: "res/icon_game/gba/Boukyaku no Senritsu (J)(Independent).webp", name: "Boukyaku no Senritsu", path: "Boukyaku no Senritsu (J)(Independent)", type: "gba", banner: "res/icon_game/banner/gba_boukyaku_no_senritsu.webp"},
    {res: "res/icon_game/gba/Classic NES - Super Mario Bros. GBA.webp", name: "Classic NES - Super Mario Bros.", path: "Classic NES - Super Mario Bros. GBA", type: "gba", banner: "res/icon_game/banner/gba_classic_nes_super_mario_bros.webp"},
    {res: "res/icon_game/gba/Super Mario Advance (U) [!].webp", name: "Super Mario Advance", path: "Super Mario Advance (U) [!]", type: "gba", banner: "res/icon_game/banner/gba_super_mario_advance.webp"},
    {res: "res/icon_game/gba/Super Mario Advance 2 - Super Mario World (U) [!].webp", name: "Super Mario Advance 2 - Super Mario World", path: "Super Mario Advance 2 - Super Mario World (U) [!]", type: "gba", banner: "res/icon_game/banner/gba_super_mario_advance_2_super_mario_world.webp"},
    {res: "res/icon_game/gba/Super Mario Advance 3 - Yoshi's Island (U) [!].webp", name: "Super Mario Advance 3 - Yoshi's Island", path: "Super Mario Advance 3 - Yoshi's Island (U) [!]", type: "gba", banner: "res/icon_game/banner/gba_super_mario_advance_3_yoshi_s_island.webp"},
    {res: "res/icon_game/gba/Super Mario Advance 4 - Super Mario Bros. 3 (U) (V1.1).webp", name: "Super Mario Advance 4 - Super Mario Bros. 3", path: "Super Mario Advance 4 - Super Mario Bros. 3 (U) (V1.1)", type: "gba", banner: "res/icon_game/banner/gba_super_mario_advance_4_super_mario_bros_3.webp"},
    {res: "res/icon_game/gba/Mario Kart Super Circuit (U) [!].webp", name: "Mario Kart Super Circuit", path: "Mario Kart Super Circuit (U) [!]", type: "gba", banner: "res/icon_game/banner/gba_mario_kart_super_circuit.webp"},
    {res: "res/icon_game/gba/Mario & Luigi - Superstar Saga (U).webp", name: "Mario & Luigi - Superstar Saga", path: "Mario & Luigi - Superstar Saga (U)", type: "gba", banner: "res/icon_game/banner/gba_mario_luigi_superstar_saga.webp"},
    {res: "res/icon_game/gba/Mario Party Advance (U).webp", name: "Mario Party Advance", path: "Mario Party Advance (U)", type: "gba", banner: "res/icon_game/banner/gba_mario_party_advance.webp"},
    {res: "res/icon_game/gba/Wario Land 4 (UE) [!].webp", name: "Wario Land 4", path: "Wario Land 4 (UE) [!]", type: "gba", banner: "res/icon_game/banner/gba_wario_land_4.webp"},
    {res: "res/icon_game/gba/Classic NES - the Legend of Zelda GBA.webp", name: "Classic NES - the Legend of Zelda", path: "Classic NES - the Legend of Zelda GBA", type: "gba", banner: "res/icon_game/banner/gba_classic_nes_the_legend_of_zelda.webp"},
    {res: "res/icon_game/gba/Legend of Zelda, The - A Link To The Past Four Swords (U) [!].webp", name: "The Legend of Zelda - A Link To The Past Four Swords", path: "Legend of Zelda, The - A Link To The Past Four Swords (U) [!]", type: "gba", banner: "res/icon_game/banner/gba_the_legend_of_zelda_a_link_to_the_past_four_swords.webp"},
    {res: "res/icon_game/gba/Legend of Zelda, The - The Minish Cap (U).webp", name: "The Legend of Zelda - The Minish Cap", path: "Legend of Zelda, The - The Minish Cap (U)", type: "gba", banner: "res/icon_game/banner/gba_the_legend_of_zelda_the_minish_cap.webp"},
    {res: "res/icon_game/gba/Crash Bandicoot - the Huge Adventure GBA.webp", name: "Crash Bandicoot - the Huge Adventure", path: "Crash Bandicoot - the Huge Adventure GBA", type: "gba", banner: "res/icon_game/banner/gba_crash_bandicoot_the_huge_adventure.webp"},
    {res: "res/icon_game/gba/Donkey Kong Country GBA.webp", name: "Donkey Kong Country", path: "Donkey Kong Country GBA", type: "gba", banner: "res/icon_game/banner/gba_donkey_kong_country.webp"},
    {res: "res/icon_game/gba/Donkey Kong Country 3 GBA.webp", name: "Donkey Kong Country 3", path: "Donkey Kong Country 3 GBA", type: "gba", banner: "res/icon_game/banner/gba_donkey_kong_country_3.webp"},
    {res: "res/icon_game/gba/Dragonball Z - the Legacy of Goku GBA.webp", name: "DBZ - Legacy of Goku", path: "Dragonball Z - the Legacy of Goku GBA", type: "gba", banner: "res/icon_game/banner/gba_dbz_legacy_of_goku.webp"},
    {res: "res/icon_game/gba/Dragonball Z - the Legacy of Goku 2 GBA.webp", name: "DBZ - Legacy of Goku 2", path: "Dragonball Z - the Legacy of Goku 2 GBA", type: "gba", banner: "res/icon_game/banner/gba_dbz_legacy_of_goku_2.webp"},
    {res: "res/icon_game/gba/Dragonball Z - Buu's Fury GBA.webp", name: "Dragonball Z - Buu's Fury", path: "Dragonball Z - Buu's Fury GBA", type: "gba", banner: "res/icon_game/banner/gba_dragonball_z_buu_s_fury.webp"},
    {res: "res/icon_game/gba/Dragonball Z - Supersonic Warriors GBA.webp", name: "Dragonball Z - Supersonic Warriors", path: "Dragonball Z - Supersonic Warriors GBA", type: "gba", banner: "res/icon_game/banner/gba_dragonball_z_supersonic_warriors.webp"},
    {res: "res/icon_game/gba/Dragonball - Advanced Adventure GBA.webp", name: "Dragonball - Advanced Adventure", path: "Dragonball - Advanced Adventure GBA", type: "gba", banner: "res/icon_game/banner/gba_dragonball_advanced_adventure.webp"},
    {res: "res/icon_game/gba/Dragonball GT - Transformation GBA.webp", name: "Dragonball GT - Transformation", path: "Dragonball GT - Transformation GBA", type: "gba", banner: "res/icon_game/banner/gba_dragonball_gt_transformation.webp"},
    {res: "res/icon_game/gba/FIFA 2007 GBA.webp", name: "FIFA 2007", path: "FIFA 2007 GBA", type: "gba", banner: "res/icon_game/banner/gba_fifa_2007.webp"},
    {res: "res/icon_game/gba/Final Fantasy - Tactics Advanced GBA.webp", name: "Final Fantasy - Tactics Advanced", path: "Final Fantasy - Tactics Advanced GBA", type: "gba", banner: "res/icon_game/banner/gba_final_fantasy_tactics_advanced.webp"},
    {res: "res/icon_game/gba/Fire Emblem (E)(Independent).webp", name: "Fire Emblem", path: "Fire Emblem (E)(Independent)", type: "gba", banner: "res/icon_game/banner/gba_fire_emblem.webp"},
    {res: "res/icon_game/gba/Fire Emblem - the Sacred Stones GBA.webp", name: "Fire Emblem - the Sacred Stones", path: "Fire Emblem - the Sacred Stones GBA", type: "gba", banner: "res/icon_game/banner/gba_fire_emblem_the_sacred_stones.webp"},
    {res: "res/icon_game/gba/Golden Sun (UE) [!].webp", name: "Golden Sun", path: "Golden Sun (UE) [!]", type: "gba", banner: "res/icon_game/banner/gba_golden_sun.webp"},
    {res: "res/icon_game/gba/Grand Theft Auto Advance (U).webp", name: "Grand Theft Auto Advance", path: "Grand Theft Auto Advance (U)", type: "gba", banner: "res/icon_game/banner/gba_grand_theft_auto_advance.webp"},
    {res: "res/icon_game/gba/Kirby - Nightmare in Dreamland (U) [!].webp", name: "Kirby - Nightmare in Dreamland", path: "Kirby - Nightmare in Dreamland (U) [!]", type: "gba", banner: "res/icon_game/banner/gba_kirby_nightmare_in_dreamland.webp"},
    {res: "res/icon_game/gba/Kirby And The Amazing Mirror (E)(Rising Sun).webp", name: "Kirby And The Amazing Mirror", path: "Kirby And The Amazing Mirror (E)(Rising Sun)", type: "gba", banner: "res/icon_game/banner/gba_kirby_and_the_amazing_mirror.webp"},
    {res: "res/icon_game/gba/Madagascar (E)(Rising Sun).webp", name: "Madagascar", path: "Madagascar (E)(Rising Sun)", type: "gba", banner: "res/icon_game/banner/gba_madagascar.webp"},
    {res: "res/icon_game/gba/Megaman Zero 4 (U).webp", name: "Megaman Zero 4", path: "Megaman Zero 4 (U)", type: "gba", banner: "res/icon_game/banner/gba_megaman_zero_4.webp"},
    {res: "res/icon_game/gba/Metal Slug Advance (U).webp", name: "Metal Slug Advance", path: "Metal Slug Advance (U)", type: "gba", banner: "res/icon_game/banner/gba_metal_slug_advance.webp"},
    {res: "res/icon_game/gba/Metroid - Fusion (E)(FlashAdvance).webp", name: "Metroid - Fusion", path: "Metroid - Fusion (E)(FlashAdvance)", type: "gba", banner: "res/icon_game/banner/gba_metroid_fusion.webp"},
    {res: "res/icon_game/gba/Mortal Kombat Advance (U).webp", name: "Mortal Kombat Advance", path: "Mortal Kombat Advance (U)", type: "gba", banner: "res/icon_game/banner/gba_mortal_kombat_advance.webp"},
    {res: "res/icon_game/gba/Mother 3 (Eng. Translation 1.1).webp", name: "Mother 3", path: "Mother 3 (Eng. Translation 1.1)", type: "gba", banner: "res/icon_game/banner/gba_mother_3.webp"},
    {res: "res/icon_game/gba/Naruto - Ninja Council (U).webp", name: "Naruto - Ninja Council", path: "Naruto - Ninja Council (U)", type: "gba", banner: "res/icon_game/banner/gba_naruto_ninja_council.webp"},
    {res: "res/icon_game/gba/Naruto - Ninja Council 2 (U).webp", name: "Naruto - Ninja Council 2", path: "Naruto - Ninja Council 2 (U)", type: "gba", banner: "res/icon_game/banner/gba_naruto_ninja_council_2.webp"},
    {res: "res/icon_game/gba/One Piece - Going Baseball Haejeok Yaku (K)(Independent).webp", name: "One Piece - Going Baseball Haejeok Yaku", path: "One Piece - Going Baseball Haejeok Yaku (K)(Independent)", type: "gba", banner: "res/icon_game/banner/gba_one_piece_going_baseball_haejeok_yaku.webp"},
    {res: "res/icon_game/gba/Phantasy Star Collection (E)(Patience).webp", name: "Phantasy Star Collection", path: "Phantasy Star Collection (E)(Patience)", type: "gba", banner: "res/icon_game/banner/gba_phantasy_star_collection.webp"},
    // File nguồn tên "..._GoombaV2.2 .zip" — dư một dấu cách trước .zip. Cắt ở đây,
    // và upload-roms.sh cũng cắt, để key trên R2 khớp. Giữ dấu cách thì quá dễ vỡ:
    // nhiều công cụ tự strip khoảng trắng cuối tên và lượt tải sẽ 404 không rõ lý do.
    // Ten file ghi "White Version" nhung vao game hien ra Pokemon Blue: ban hack chi
    // doi bang mau, noi dung van la Blue chay qua Goomba. Chi sua `name` va anh bia
    // cho dung thu user thay; `path` GIU NGUYEN vi do la ten object that tren R2, doi
    // la tai ve 404.
    {res: "res/icon_game/gba/Pokemon White Version by MB Hacks (Blue Hack)_GoombaV2.2.webp", name: "Pokemon Blue Version", path: "Pokemon White Version by MB Hacks (Blue Hack)_GoombaV2.2", type: "gba", banner: "res/icon_game/banner/gba_pokemon_blue_version.webp"},
    {res: "res/icon_game/gba/Pokemon - Ruby Version (U) (V1.1).webp", name: "Pokemon - Ruby Version", path: "Pokemon - Ruby Version (U) (V1.1)", type: "gba", banner: "res/icon_game/banner/gba_pokemon_ruby_version.webp"},
    {res: "res/icon_game/gba/Pokemon - Sapphire Version (U) (V1.1).webp", name: "Pokemon - Sapphire Version", path: "Pokemon - Sapphire Version (U) (V1.1)", type: "gba", banner: "res/icon_game/banner/gba_pokemon_sapphire_version.webp"},
    {res: "res/icon_game/gba/Pokemon - Fire Red Version (U) (V1.1).webp", name: "Pokemon - Fire Red Version", path: "Pokemon - Fire Red Version (U) (V1.1)", type: "gba", banner: "res/icon_game/banner/gba_pokemon_fire_red_version.webp"},
    {res: "res/icon_game/gba/Pokemon - Leaf Green Version (U) (V1.1).webp", name: "Pokemon - Leaf Green Version", path: "Pokemon - Leaf Green Version (U) (V1.1)", type: "gba", banner: "res/icon_game/banner/gba_pokemon_leaf_green_version.webp"},
    {res: "res/icon_game/gba/Pokemon - Emerald Version (U).webp", name: "Pokemon - Emerald Version", path: "Pokemon - Emerald Version (U)", type: "gba", banner: "res/icon_game/banner/gba_pokemon_emerald_version.webp"},
    {res: "res/icon_game/gba/Pokemon Mystery Dungeon - Red Rescue Team (U).webp", name: "Pokemon Mystery Dungeon - Red Rescue Team", path: "Pokemon Mystery Dungeon - Red Rescue Team (U)", type: "gba", banner: "res/icon_game/banner/gba_pokemon_mystery_dungeon_red_rescue_team.webp"},
    {res: "res/icon_game/gba/Power Pro Kun Pocket 7 (J)(Caravan).webp", name: "Power Pro Kun Pocket 7", path: "Power Pro Kun Pocket 7 (J)(Caravan)", type: "gba", banner: "res/icon_game/banner/gba_power_pro_kun_pocket_7.webp"},
    {res: "res/icon_game/gba/Robots (E)(Caravan).webp", name: "Robots", path: "Robots (E)(Caravan)", type: "gba", banner: "res/icon_game/banner/gba_robots.webp"},
    {res: "res/icon_game/gba/Sonic Advance 3 (U) (M6).webp", name: "Sonic Advance 3", path: "Sonic Advance 3 (U) (M6)", type: "gba", banner: "res/icon_game/banner/gba_sonic_advance_3.webp"},
    {res: "res/icon_game/gba/The Simpson's Road Rage (E)(Suxxors).webp", name: "The Simpson's Road Rage", path: "The Simpson's Road Rage (E)(Suxxors)", type: "gba", banner: "res/icon_game/banner/gba_the_simpson_s_road_rage.webp"},
    {res: "res/icon_game/gba/Yggdra Union (J)(Caravan).webp", name: "Yggdra Union", path: "Yggdra Union (J)(Caravan)", type: "gba", banner: "res/icon_game/banner/gba_yggdra_union.webp"},
    {res: "res/icon_game/gba/Yu-Gi-Oh! - GX Duel Academy (U).webp", name: "Yu-Gi-Oh! - GX Duel Academy", path: "Yu-Gi-Oh! - GX Duel Academy (U)", type: "gba", banner: "res/icon_game/banner/gba_yu_gi_oh_gx_duel_academy.webp"}
];

var GenesisGameList = [
    {res: "res/icon_game/genesis/Aladdin (E) [!].webp", name: "Aladdin", path: "Aladdin (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_aladdin.webp"},
    {res: "res/icon_game/genesis/Alex Kidd in the Enchanted Castle (E) [!].webp", name: "Alex Kidd in the Enchanted Castle", path: "Alex Kidd in the Enchanted Castle (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_alex_kidd_in_the_enchanted_castle.webp"},
    {res: "res/icon_game/genesis/Altered Beast (JU) (REV 01) [!].webp", name: "Altered Beast", path: "Altered Beast (JU) (REV 01) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_altered_beast.webp"},
    {res: "res/icon_game/genesis/Batman (E).webp", name: "Batman", path: "Batman (E)", type: "genesis", banner: "res/icon_game/banner/genesis_batman.webp"},
    {res: "res/icon_game/genesis/Castlevania - Bloodlines (U) [!].webp", name: "Castlevania - Bloodlines", path: "Castlevania - Bloodlines (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_castlevania_bloodlines.webp"},
    {res: "res/icon_game/genesis/Comix Zone (1) [!].webp", name: "Comix Zone", path: "Comix Zone (1) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_comix_zone.webp"},
    {res: "res/icon_game/genesis/Contra - Hard Corps (U) [!].webp", name: "Contra - Hard Corps", path: "Contra - Hard Corps (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_contra_hard_corps.webp"},
    {res: "res/icon_game/genesis/Dune - The Battle for Arrakis (E).webp", name: "Dune - The Battle for Arrakis", path: "Dune - The Battle for Arrakis (E)", type: "genesis", banner: "res/icon_game/banner/genesis_dune_the_battle_for_arrakis.webp"},
    {res: "res/icon_game/genesis/Earthworm Jim (E) [!].webp", name: "Earthworm Jim", path: "Earthworm Jim (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_earthworm_jim.webp"},
    {res: "res/icon_game/genesis/Golden Axe (JU) (REV 00) [!].webp", name: "Golden Axe", path: "Golden Axe (JU) (REV 00) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_golden_axe.webp"},
    {res: "res/icon_game/genesis/Golden Axe II (JUE) [!].webp", name: "Golden Axe II", path: "Golden Axe II (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_golden_axe_ii.webp"},
    {res: "res/icon_game/genesis/Lion King, The (UEJ) [!].webp", name: "The Lion King", path: "Lion King, The (UEJ) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_the_lion_king.webp"},
    {res: "res/icon_game/genesis/Mega Man - The Wily Wars (E).webp", name: "Mega Man - The Wily Wars", path: "Mega Man - The Wily Wars (E)", type: "genesis", banner: "res/icon_game/banner/genesis_mega_man_the_wily_wars.webp"},
    {res: "res/icon_game/genesis/Mortal Kombat (JUE) (REV 00) [!].webp", name: "Mortal Kombat", path: "Mortal Kombat (JUE) (REV 00) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_mortal_kombat.webp"},
    {res: "res/icon_game/genesis/Mortal Kombat 3 (4) [!].webp", name: "Mortal Kombat 3", path: "Mortal Kombat 3 (4) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_mortal_kombat_3.webp"},
    {res: "res/icon_game/genesis/Ultimate Mortal Kombat 3 (UE).webp", name: "Ultimate Mortal Kombat 3", path: "Ultimate Mortal Kombat 3 (UE)", type: "genesis", banner: "res/icon_game/banner/genesis_ultimate_mortal_kombat_3.webp"},
    {res: "res/icon_game/genesis/Mortal Combat 5 (Unl) [c][!].webp", name: "Mortal Combat 5", path: "Mortal Combat 5 (Unl) [c][!]", type: "genesis", banner: "res/icon_game/banner/genesis_mortal_combat_5.webp"},
    {res: "res/icon_game/genesis/Pac-Man 2 - The New Adventures (U) [!].webp", name: "Pac-Man 2 - The New Adventures", path: "Pac-Man 2 - The New Adventures (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_pac_man_2_the_new_adventures.webp"},
    {res: "res/icon_game/genesis/Quack Shot Starring Donald Duck (JUE) (REV 01) [!].webp", name: "Quack Shot Starring Donald Duck", path: "Quack Shot Starring Donald Duck (JUE) (REV 01) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_quack_shot_starring_donald_duck.webp"},
    {res: "res/icon_game/genesis/Rambo III (JUE) (REV 00).webp", name: "Rambo III", path: "Rambo III (JUE) (REV 00)", type: "genesis", banner: "res/icon_game/banner/genesis_rambo_iii.webp"},
    {res: "res/icon_game/genesis/Revenge of Shinobi, The (JUE) (REV 03).webp", name: "The Revenge of Shinobi", path: "Revenge of Shinobi, The (JUE) (REV 03)", type: "genesis", banner: "res/icon_game/banner/genesis_the_revenge_of_shinobi.webp"},
    {res: "res/icon_game/genesis/Shinobi 3 - Return of the Ninja Master (U) [!].webp", name: "Shinobi 3 - Return of the Ninja Master", path: "Shinobi 3 - Return of the Ninja Master (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_shinobi_3_return_of_the_ninja_master.webp"},
    {res: "res/icon_game/genesis/Ristar (UE) [!].webp", name: "Ristar", path: "Ristar (UE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_ristar.webp"},
    // Đã gỡ "Road Rash (U) [b1]": bản dump hỏng. Chạy thử trên máy thì core nạp và
    // emulate bình thường ở 60fps nhưng màn hình đen vĩnh viễn — game không bao giờ
    // boot. Hai phần sau bên dưới là bản [!] nên vẫn chơi được.
    {res: "res/icon_game/genesis/Road Rash II (UEJ) [!].webp", name: "Road Rash II", path: "Road Rash II (UEJ) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_road_rash_ii.webp"},
    {res: "res/icon_game/genesis/Road Rash 3 (UEJ) [!].webp", name: "Road Rash 3", path: "Road Rash 3 (UEJ) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_road_rash_3.webp"},
    {res: "res/icon_game/genesis/Shining Force II (E) [!].webp", name: "Shining Force II", path: "Shining Force II (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_shining_force_ii.webp"},
    {res: "res/icon_game/genesis/Sonic the Hedgehog (JUE) [!].webp", name: "Sonic the Hedgehog", path: "Sonic the Hedgehog (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_the_hedgehog.webp"},
    {res: "res/icon_game/genesis/Sonic the Hedgehog 2 (JUE) [!].webp", name: "Sonic the Hedgehog 2", path: "Sonic the Hedgehog 2 (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_the_hedgehog_2.webp"},
    {res: "res/icon_game/genesis/Sonic the Hedgehog 3 (E).webp", name: "Sonic the Hedgehog 3", path: "Sonic the Hedgehog 3 (E)", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_the_hedgehog_3.webp"},
    {res: "res/icon_game/genesis/Sonic and Knuckles (JUE) [!].webp", name: "Sonic and Knuckles", path: "Sonic and Knuckles (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_and_knuckles.webp"},
    {res: "res/icon_game/genesis/Sonic and Knuckles & Sonic 2 (JUE) [!].webp", name: "Sonic and Knuckles 2", path: "Sonic and Knuckles & Sonic 2 (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_and_knuckles_2.webp"},
    {res: "res/icon_game/genesis/Sonic and Knuckles & Sonic 3 (JUE) [!].webp", name: "Sonic and Knuckles 3", path: "Sonic and Knuckles & Sonic 3 (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_and_knuckles_3.webp"},
    {res: "res/icon_game/genesis/Sonic Spinball (E) [!].webp", name: "Sonic Spinball", path: "Sonic Spinball (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sonic_spinball.webp"},
    {res: "res/icon_game/genesis/Spider-Man and Venom - Maximum Carnage (JUE) [!].webp", name: "Spider-Man and Venom - Maximum Carnage", path: "Spider-Man and Venom - Maximum Carnage (JUE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_spider_man_and_venom_maximum_carnage.webp"},
    {res: "res/icon_game/genesis/Story of Thor, The - A Successor of The Light (8) (Eng).webp", name: "The Story of Thor - A Successor of The Light", path: "Story of Thor, The - A Successor of The Light (8) (Eng)", type: "genesis", banner: "res/icon_game/banner/genesis_the_story_of_thor_a_successor_of_the_light.webp"},
    {res: "res/icon_game/genesis/Street Fighter 2 Special Champion Edition (E) [!].webp", name: "Street Fighter 2 Special Champion Edition", path: "Street Fighter 2 Special Champion Edition (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_street_fighter_2_special_champion_edition.webp"},
    {res: "res/icon_game/genesis/Street Fighter 2 Turbo (U) [h1].webp", name: "Street Fighter 2 Turbo", path: "Street Fighter 2 Turbo (U) [h1]", type: "genesis", banner: "res/icon_game/banner/genesis_street_fighter_2_turbo.webp"},
    {res: "res/icon_game/genesis/Streets of Rage (JUE) (REV 00) [!].webp", name: "Streets of Rage", path: "Streets of Rage (JUE) (REV 00) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_streets_of_rage.webp"},
    {res: "res/icon_game/genesis/Streets of Rage 2 (U) [!].webp", name: "Streets of Rage 2", path: "Streets of Rage 2 (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_streets_of_rage_2.webp"},
    {res: "res/icon_game/genesis/Streets of Rage 3 (E).webp", name: "Streets of Rage 3", path: "Streets of Rage 3 (E)", type: "genesis", banner: "res/icon_game/banner/genesis_streets_of_rage_3.webp"},
    {res: "res/icon_game/genesis/Sunset Riders (U) [!].webp", name: "Sunset Riders", path: "Sunset Riders (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_sunset_riders.webp"},
    // Bản [b1] này lại chạy tốt (đã kiểm trên máy, vào thẳng màn chơi) nên giữ.
    {res: "res/icon_game/genesis/Super Mario World (Unl) [b1].webp", name: "Super Mario Bros", path: "Super Mario World (Unl) [b1]", type: "genesis", banner: "res/icon_game/banner/genesis_super_mario_bros.webp"},
    // Đã gỡ "Super Street Fighter II - The New Challengers (U) [b1]": bản dump hỏng,
    // đứng ở màn cam đặc. Bản Genesis thay thế là "Street Fighter 2 Special Champion
    // Edition (E) [!]" ở trên, và bản SNES cùng tên vẫn còn trong danh sách SNES.
    {res: "res/icon_game/genesis/Teenage Mutant Ninja Turtles - The Hyperstone Heist (U) [!].webp", name: "Teenage Mutant Ninja Turtles - The Hyperstone Heist", path: "Teenage Mutant Ninja Turtles - The Hyperstone Heist (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_teenage_mutant_ninja_turtles_the_hyperstone_heist.webp"},
    {res: "res/icon_game/genesis/Tiny Toon Adventures - Buster's Hidden Treasure (E) [!].webp", name: "Tiny Toon Adventures - Buster's Hidden Treasure", path: "Tiny Toon Adventures - Buster's Hidden Treasure (E) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_tiny_toon_adventures_buster_s_hidden_treasure.webp"},
    {res: "res/icon_game/genesis/Toejam & Earl (U) (REV 02).webp", name: "Toejam & Earl", path: "Toejam & Earl (U) (REV 02)", type: "genesis", banner: "res/icon_game/banner/genesis_toejam_earl.webp"},
    {res: "res/icon_game/genesis/Top Gear 2 (U) [!].webp", name: "Top Gear 2", path: "Top Gear 2 (U) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_top_gear_2.webp"},
    {res: "res/icon_game/genesis/Toy Story (8) [!].webp", name: "Toy Story", path: "Toy Story (8) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_toy_story.webp"},
    {res: "res/icon_game/genesis/Vectorman (U).webp", name: "Vectorman", path: "Vectorman (U)", type: "genesis", banner: "res/icon_game/banner/genesis_vectorman.webp"},
    {res: "res/icon_game/genesis/Wonder Boy In Monster World (UE) [!].webp", name: "Wonder Boy In Monster World", path: "Wonder Boy In Monster World (UE) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_wonder_boy_in_monster_world.webp"},
    {res: "res/icon_game/genesis/X-Men (E).webp", name: "X-Men", path: "X-Men (E)", type: "genesis", banner: "res/icon_game/banner/genesis_x_men.webp"},
    {res: "res/icon_game/genesis/X-Men 2 - Clone Wars (JEU) [!].webp", name: "X-Men 2 - Clone Wars", path: "X-Men 2 - Clone Wars (JEU) [!]", type: "genesis", banner: "res/icon_game/banner/genesis_x_men_2_clone_wars.webp"}
];

// PS1 khác bốn hệ trên ở chỗ ROM là ảnh đĩa CD, không phải cartridge: mỗi game
// vài trăm MB nên "path" trỏ tới file .chd (đĩa đã nén) chứ không phải .zip, và
// RomDownloader tự biết chuyện đó qua RomDownloader.extensionFor("ps1").
// Tên trong "path" phải trùng ĐÚNG tên file .cue lúc convert, vì chdman đặt tên
// .chd theo tên .cue — kể cả dấu nháy và dấu chấm than.
var PS1GameList = [
    {res: "res/icon_game/ps1/Bomberman World (USA).webp", name: "Bomberman World", path: "Bomberman World (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_bomberman_world.webp"},
    {res: "res/icon_game/ps1/Crash Bash (USA).webp", name: "Crash Bash", path: "Crash Bash (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_crash_bash.webp"},
    {res: "res/icon_game/ps1/Disney's Aladdin in Nasira's Revenge (USA).webp", name: "Aladdin in Nasira's Revenge", path: "Disney's Aladdin in Nasira's Revenge (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_aladdin_in_nasira_s_revenge.webp"},
    {res: "res/icon_game/ps1/Disney's Hercules Action Game (USA) (Rerelease).webp", name: "Hercules Action Game", path: "Disney's Hercules Action Game (USA) (Rerelease)", type: "ps1", banner: "res/icon_game/banner/ps1_hercules_action_game.webp"},
    {res: "res/icon_game/ps1/Dragon Ball Z - Ultimate Battle 22 (Europe).webp", name: "Dragon Ball Z - Ultimate Battle 22", path: "Dragon Ball Z - Ultimate Battle 22 (Europe)", type: "ps1", banner: "res/icon_game/banner/ps1_dragon_ball_z_ultimate_battle_22.webp"},
    {res: "res/icon_game/ps1/Mega Man X5 (USA).webp", name: "Mega Man X5", path: "Mega Man X5 (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_mega_man_x5.webp"},
    {res: "res/icon_game/ps1/Metal Slug X (USA).webp", name: "Metal Slug X", path: "Metal Slug X (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_metal_slug_x.webp"},
    {res: "res/icon_game/ps1/Road Rash (USA).webp", name: "Road Rash", path: "Road Rash (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_road_rash.webp"},
    {res: "res/icon_game/ps1/Tomba! 2 - The Evil Swine Return (USA).webp", name: "Tomba! 2 - The Evil Swine Return", path: "Tomba! 2 - The Evil Swine Return (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_tomba_2_the_evil_swine_return.webp"},
    {res: "res/icon_game/ps1/X-Men vs. Street Fighter (USA).webp", name: "X-Men vs. Street Fighter", path: "X-Men vs. Street Fighter (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_x_men_vs_street_fighter.webp"},
    {res: "res/icon_game/ps1/Bloody Roar 2 - Bringer of the New Age (Europe).webp", name: "Bloody Roar 2", path: "Bloody Roar 2 - Bringer of the New Age (Europe)", type: "ps1", banner: "res/icon_game/banner/ps1_bloody_roar_2.webp"},
    {res: "res/icon_game/ps1/Castlevania - Symphony of the Night (USA).webp", name: "Castlevania - Symphony of the Night", path: "Castlevania - Symphony of the Night (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_castlevania_symphony_of_the_night.webp"},
    {res: "res/icon_game/ps1/Disney's Tarzan (USA).webp", name: "Tarzan", path: "Disney's Tarzan (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_tarzan.webp"},
    {res: "res/icon_game/ps1/Spider-Man 2 - Enter - Electro (USA).webp", name: "Spider-Man 2 - Enter Electro", path: "Spider-Man 2 - Enter - Electro (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_spider_man_2_enter_electro.webp"},
    {res: "res/icon_game/ps1/Tekken 3 (USA).webp", name: "Tekken 3", path: "Tekken 3 (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_tekken_3.webp"},
    {res: "res/icon_game/ps1/Disney's The Lion King - Simba's Mighty Adventure (USA).webp", name: "The Lion King - Simba's Mighty Adventure", path: "Disney's The Lion King - Simba's Mighty Adventure (USA)", type: "ps1", banner: "res/icon_game/banner/ps1_the_lion_king_simba_s_mighty_adventure.webp"}
];

// Thứ tự ở đây là thứ tự tab hiển thị.
var EmulatorSystems = [
    { id: "nes",     label: "NES",     list: function () { return NESGameList; } },
    { id: "snes",    label: "SNES",    list: function () { return SNESGameList; } },
    { id: "gba",     label: "GBA",     list: function () { return GBAGameList; } },
    { id: "genesis", label: "GENESIS", list: function () { return GenesisGameList; } },
    { id: "ps1",     label: "PS1",     list: function () { return PS1GameList; } },
    // MY GAMES (13/12/2026): game nguoi choi tu nhap (Files / Wi-Fi / Paste). native:false = khong hoi core, khong chep
    // object game; when() = chi hien khi co cau thu vien native (iOS: IOSLibrary). Xem MyGames cuoi GUIsPortrait.js.
    { id: "mygames", label: "MY GAMES", title: "MY GAMES", native: false,
      when: function () { return typeof MyGames !== "undefined" && MyGames.available(); },
      list: function () { return (typeof MyGames !== "undefined" && MyGames.available()) ? MyGames.list() : []; } },
    // Casual KHÔNG phải một hệ máy giả lập: không core, không ROM, không tải gì.
    // Vẫn cắm vào đúng mảng này vì cả bộ máy dải tab đã sẵn: dựng tab, lọc lưới,
    // trượt pageview, đổi màu chữ. Làm một màn riêng chỉ để hiện đúng cái lưới ấy
    // là chép lại y nguyên chỗ code này, rồi có ngày hai bản lệch nhau.
    //
    // native:false là cờ cho hai chỗ, cả hai đều bắt buộc:
    //   1. initSystemTabs — đừng hỏi CoreRegistry. Hỏi thì Java trả false (làm gì
    //      có core tên "casual") và tab bị ẩn ngay lúc dựng.
    //   2. applySystemFilter — đừng sao chép object game. Xem lý do tại chỗ đó.
    // Trả CasualGames chứ không phải CasualGameList: tab này chỉ tồn tại sau khi
    // đã mở khoá (updateSystemTabsVisual ẩn cả dải tab trước đó), nên đây đúng là
    // trường hợp DUY NHẤT được hiện 12 game cloud. Game pixel không lọt vào đây —
    // chúng nằm ở PixelGames và chỉ hiện ở hai màn chưa mở khoá.
    { id: "casual",  label: "CASUAL",  native: false, list: function () { return CasualGames; } },
    // CARDS là tab RIÊNG, không nhập vào CASUAL. Hai lý do, cái thứ hai mới là
    // cái quan trọng:
    //   1. Người tìm game bài tìm bằng mắt theo cụm. Trộn ba ô bài vào giữa 12 ô
    //      arcade/puzzle là chúng biến mất trong lưới.
    //   2. 21 game casual đang ĐÓNG BĂNG (người chơi đang chơi bản live). Tab
    //      riêng nghĩa là mảng riêng, phần CDN riêng, không có cú publish nào của
    //      nhóm bài chạm được vào mảng CasualGames.
    // native:false y như casual — xem chú thích ngay trên, cả hai chỗ dùng cờ này
    // đều kiểm tra `native === false` chứ không kiểm tra id, nên không phải sửa gì.
    // `title`: tiêu đề màn khi tab này được chọn (mặc định label + " GAMES";
    // "CARDS GAMES" đọc ngang tai nên đặt riêng).
    { id: "cards",   label: "CARDS",   title: "CARD GAMES", native: false, list: function () { return CardGames; } },
    // Tab PIXEL (05/10): 9 game pixel nướng sẵn trong APK (PixelGames), chạm là chơi
    // ngay, không tải gì. reviewOnly: CHỈ hiện khi id "pixel" nằm trong reviewTabs
    // của config (màn review + màn chưa mở khoá); dải tab đầy đủ sau khi mở khoá
    // KHÔNG BAO GIỜ có nó (GuiRetroGames.visibleSystems lọc ra). Icon 8-bit
    // res/icon_system/pixel.png đi theo phần vỏ CDN (cdn-parts.json, portal.extra).
    { id: "pixel",   label: "PIXEL",   title: "PIXEL GAMES", native: false, reviewOnly: true, list: function () { return PixelGames; } }
];

// Mấy game nhỏ viết bằng JS, chạy thẳng trong cocos. CHIA LÀM HAI MẢNG, vì hai
// nhóm này có số phận khác hẳn nhau:
//
//   CasualGames  12 game "hiện đại". TẤT CẢ đều khai `cloud: true` trong
//                cdn-parts.json, nghĩa là mã lẫn ảnh KHÔNG đóng vào APK — chạm ô
//                mới tải về. Chỉ hiện ở tab CASUAL của GuiRetroGames, và chỉ khi
//                đã mở khoá đủ tab.
//   PixelGames   9 game pixel cũ, nướng sẵn trong APK. Chạm là vào NGAY, không
//                qua đường hỏi/tải CDN (xem GUIs.launchJSGame). Đây là danh sách
//                DUY NHẤT được hiện ở chế độ review (GuiCasualGames) và ở
//                GuiRetroGames lúc chưa mở khoá / còn trong delay time — hai màn
//                mà người duyệt Google Play và người vừa cài nhìn thấy, nơi ô nào
//                chạm vào cũng phải mở được tức thì.
//
// Ranh giới đó THAY CHO hàm CasualOfflineGames() cũ: hàm ấy lọc theo cờ cloud lúc
// chạy, giờ hai nhóm đã tách hẳn nên không còn gì để lọc.
//
// CasualGameList (= CasualGames nối PixelGames) vẫn còn, và vẫn PHẢI còn: đó là
// bảng TRA CỨU dùng chung cho mọi scene casual — GUIs.runJSGameScene tra cờ
// `portrait`, GUIs._runJSScene tra `name` để đặt tên sự kiện analytics. Tra thiếu
// một mảng là game bên mảng kia chạy sai khung hoặc mất tên trong báo cáo.
//
// THỨ TỰ TRONG TỪNG MẢNG LÀ THỨ TỰ HIỂN THỊ, và nó do chủ dự án xếp tay theo mức
// đáng chơi, không theo ngày ra game. Lưới casual dài hơn một màn nên ô nào xếp
// sau hàng thứ hai là phải cuộn mới gặp — đó là lý do thứ tự ở đây đáng để xếp
// tay thay vì cứ thêm vào cuối.
//
// portrait: mấy game này bản gốc là game dọc. Ép vào khung ngang thì quãng đường vật
// thể rơi co lại quá nửa, mà quãng đó chính là thời gian phản ứng của người chơi. Cờ
// này quay máy sang dọc; xem GUIs.runJSGameScene.
//
// res: ảnh bìa thật, nằm ở res/icon_casual/ chứ KHÔNG nằm trong res/<tên game>/: thư
// mục sprite của mấy game cloud bị loại khỏi APK vì chúng khai cloud:true trong
// cdn-parts.json. Bìa thì phải có sẵn từ lần mở đầu tiên, để ô lưới không trống trước
// khi game được tải về. Game nào khai res thì GUIs.paintCasualGameIcon tự bỏ qua,
// không vẽ đè icon 8-bit lên nữa — xem chú thích đầu hàm đó.
//
// Bìa mới KHÔNG cần cài lại APK: từng file res/icon_casual/*.png được liệt kê trong
// portal.extra của cdn-parts.json, tức là đi cùng phần vỏ qua CDN. Máy đã cài bản cũ
// chỉ cần một lần publish portal là đổi bìa. (Chú thích cũ ở đây bảo ngược lại và đó
// là lý do năm game dưới từng phải vẽ tay icon bằng DrawNode — sai, đã bỏ.)
//
// ══ ĐỔI TÊN HIỂN THỊ: CHỈ ĐỘNG VÀO `name` ═══════════════════════════════════
//
// Ba ô dưới đây mang tên khác với định danh bên trong: "Stack" (scene
// StackGameScene), "Animal Connect" (OnetGameScene), "Coin Merge"
// (PocketSortGameScene) — cùng khuôn với "Galaxy Shooter" và "Pixel Bird" đã làm
// trước đó. Chỉ đổi ĐÚNG chuỗi `name`. `scene`, tên thư mục src/jsGames/*, khoá
// trong cdn-parts.json và mọi khoá localStorage giữ nguyên: đổi khoá phần CDN là
// mọi máy đã cài coi như game mới và tải lại từ đầu, còn đổi khoá localStorage là
// xoá sạch kỷ lục và ví coin của người chơi cũ.
// banner (anh 06/11 "banner feature to đẹp chứ ko phải chỉ cắt từ banner dưới"): ảnh banner YOU MIGHT LIKE riêng của
// game reskin, res/icon_casual/banner/<Id>.webp 1053 x 462 (1,5x lòng banner 702 x 308), Codex vẽ theo khuôn Pandoku anh
// duyệt (logo trái, linh vật + cảnh chơi giữa-phải, góc phải dưới chừa cho nút PLAY). Có `banner` thì GUIsPortrait
// rpMakeBanner dựng kiểu mới (ảnh phủ kín lòng banner + nút PLAY màu tab + ánh sáng lướt), không có thì kiểu cũ.
// glint: hai điểm loé sao trên logo khi vệt sáng đi qua (đv lòng banner, gốc trái trên). Đi cùng phần vỏ qua CDN như bìa.
// Bàn chơi vẽ trong banner / bìa phải ĐÚNG LUẬT game (anh 09/11: Animal Connect nối qua ô bị chặn, Coin Merge 2 + 2 ra 2,
// một số hai màu... là sai): Codex chép lại bàn mẫu dựng từ sprite thật + assert luật (scratch-mh/portal-banner/gen/
// refboards.py, bkboard.py), và cả bàn phải nằm trái 70% bề ngang để nút PLAY không che ô nào.
// Đúng luật mà vẫn phải WOW (anh 09/11 "ko wow bằng bản cũ"): đề kèm bản cũ làm mẫu bố cục / góc máy / cỡ nhân vật
// + bàn mẫu thu gọn cho quân to, vẽ phối cảnh 3D (mk_prompts_wow.py, refboards2.py).
// ── 12 game CASUAL, toàn bộ nằm trên cloud ─────────────────────────────────
// Mỗi ô ở đây phải có một mục `cloud: true` tương ứng trong cdn-parts.json.
// Thêm game vào mảng này mà quên khai cloud là nó lại bị đóng vào APK.
var CasualGames = [
    // Jam Plane: Sky Sand (anh chốt tên 16/11; trước là "Sky Sand: Airport Jam", đặt 12/11): tranh cát + bãi xe kẹt dòng Jam
    // Bus: Sandfall, skin SÂN BAY — chạm máy bay ở sân đỗ chạy ra đường lăn oval dưới billboard, hút đúng màu cát từ tranh,
    // đầy thì cất cánh; 30 màn (quay vòng như bản gốc), chỉ quảng cáo, không mạng. Chỉ có ở bản dọc. Định danh bên trong
    // (scene, thư mục src/jsGames/SandHaul, phần CDN, khoá 'sh_profile') là SandHaul. Ô vuông + banner:
    // res/icon_casual/square|banner/SandHaul.webp (Codex 13/11; 16/11 đổi sang logo JAM / PLANE + ruy băng SKY SAND, thêm
    // tay chạm máy bay sân đỗ; glint = vệt bóng chữ J và chữ M của logo mới).
    // 21/11 anh chê "sân bay vẽ bé quá, dồn hết bên trái": banner vẽ lại (Codex chép bàn mẫu sprite thật bản đang chạy — tranh cá voi,
    // vòng đường lăn, sân đỗ 2 hàng, máy bay vàng 100 % cất cánh trên nút PLAY; nguồn scratch-mh/attic-stash/portal/jp), logo cùng cỡ.
    { name: "Jam Plane",        scene: "SandHaulGameScene",      genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/SandHaul.png",
      banner: "res/icon_casual/banner/SandHaul.webp", glint: [[67, 64], [172, 63]] },
    // Witchy Feast (anh đổi tên 18/11, tên store "Witchy Feast: Cooking Diner"; trước là Witch Bites 13/11, Brew Pop): quán ăn phù thuỷ dòng Foodie Pop — chạm thùng nguyên liệu trên
    // băng chuyền, trạm nấu ra phần món, ráp burger / nước / giỏ gà giao khách; 3 tiệm x 30 ngày (đường cong số theo bản gốc, bộ
    // sinh màn tools/bp/gen.js), chỉ quảng cáo. Chỉ có ở bản dọc. Định danh bên trong (scene, thư mục src/jsGames/BrewPop, phần
    // CDN, khoá 'bp_profile', ảnh square|banner/BrewPop.webp) vẫn là BrewPop.
    { name: "Witchy Feast",     scene: "BrewPopGameScene",       genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/BrewPop.png",
      banner: "res/icon_casual/banner/BrewPop.webp", glint: [[62, 140], [185, 186]] },
    // Attic Stash (20/11, bản chơi được đầu tiên, CHƯA đẩy CDN): gác mái bừa bộn nhiều lớp — chạm món đang lộ bay vào khay 7 ô,
    // 3 món cùng loại đóng hộp lên kệ, khay đầy thì thua; 30 màn (tools/as/build-pack.py), chỉ quảng cáo. Chỉ có ở bản dọc.
    // Ô vuông + banner: res/icon_casual/square|banner/AtticStash.webp (Codex 20/11, chép bàn mẫu dựng từ sprite thật — đống đồ
    // món bị che tối, khay 7 ô vịt / 2 đèn / 2 tách + tách thứ 3 bay vào -> hộp tách trà bay lên kệ; nguồn scratch-mh/attic-stash/portal).
    // 21/11 anh chê "logo tên bé quá": banner giữ cảnh, logo kit dán to hơn (chữ cao 86 / 308 đv, ngang Witchy Feast / Jam Plane); glint theo logo mới.
    { name: "Attic Stash",      scene: "AtticStashGameScene",    genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/AtticStash.png",
      banner: "res/icon_casual/banner/AtticStash.webp", glint: [[74, 55], [180, 95]] },
    // Manor Mysteries (30/11, CHỈ CDN ManorMysteries_dev -> chỉ 2 app test thấy, lọc ở DEV_ONLY_SCENES): suy luận đặt nghi phạm lên
    // sơ đồ dinh thự (mỗi hàng / cột 1 người, đồ vật cản trừ ghế / thảm / giường, nạn nhân ở riêng một phòng với hung thủ);
    // 5 mức x 30 vụ cố định (tools/mn/build-pack.js), chỉ quảng cáo. Chỉ có ở bản dọc. Ô vuông + banner res/icon_casual/
    // square|banner/ManorMysteries.webp (Codex 30/11, scratch-mh/manor-art/kit k_tile / k_feature; check_banner ĐẠT); glint = chữ M
    // (Manor) và chữ y (Mysteries), đo trên ảnh.
    { name: "Manor Mysteries",  scene: "ManorMysteriesGameScene", genre: "Puzzle",    type: "js", portrait: true, res: "res/icon_casual/ManorMysteries.png",
      banner: "res/icon_casual/banner/ManorMysteries.webp", glint: [[55, 26], [139, 68]] },
    // Gummy Rush (01/12, CHỈ CDN SweetDash_dev -> chỉ 2 app test thấy, lọc ở DEV_ONLY_SCENES): chạy tự động kiểu runner, game
    // GỐC của studio (Gummy gấu kẹo dẻo đội mũ, nhà máy kẹo) — nhảy / nhảy đôi / trượt, năng lượng tụt theo thời gian, kẹo + xu
    // + 3 quyền năng, ăn đủ 5 chữ F-E-V-E-R vào FEVER bay; sảnh mockup 11 GUMMY RUSH (mạng 5 hồi theo giờ, cấp / XP / ngọc, bảng
    // tuần cục bộ). Định danh bên trong (scene, src/jsGames/SweetDash, phần CDN, khoá lưu) vẫn là SweetDash. Chỉ có ở bản dọc
    // nhưng CHƠI NGANG (không khai portrait -> runJSGameScene giữ khung ngang 800x500 FIXED_HEIGHT). Ô vuông + banner TẠM
    // res/icon_casual/square|banner/SweetDash.webp ghép từ sprite kit Gummy Rush (tools/sd/portal_art.py, check_banner ĐẠT),
    // chờ anh duyệt / Codex vẽ bản thật; glint = chữ G (GUMMY) + chữ H (RUSH) của logo, đo theo hộp logo trên ảnh.
    { name: "Gummy Rush",       scene: "SweetDashGameScene",     genre: "Action",     type: "js", res: "res/icon_casual/SweetDash.png",
      banner: "res/icon_casual/banner/SweetDash.webp", glint: [[39, 21], [200, 67]] },
    // Chick Carton (20/11, đợt 1 = màn 1-10 + sảnh, CHỈ CDN HopBox_dev -> chỉ 2 app test thấy): kéo khay rơm trên bàn, gà con
    // cùng màu nhảy vào ngăn, khay đầy bay đi (luật Fluffy Drop viết lại). Định danh bên trong (scene, src/jsGames/HopBox, phần
    // CDN, khoá 'hb_profile') là HopBox. Ô vuông TẠM res/icon_casual/square/HopBox.webp cắt từ mockup sảnh A1 (kit/mock916/
    // m_lobby_v2.png), chờ Codex vẽ ô + banner riêng. Gói khác 2 app test bị lọc ở DEV_ONLY_SCENES (cuối file).
    // 23/11 banner res/icon_casual/banner/HopBox.webp (Codex, kit/portal/r2/banner_r9_b.png, anh chốt bản 2 rồi sửa: gà nằm
    // TRONG ổ thò đầu, lỗ khay vuông, lưới / khay / gà nghiêng theo khung bàn; check_banner ĐẠT); glint = bóng chữ C (Chick)
    // và chữ n (Carton), đo trên ảnh.
    { name: "Chick Carton",     scene: "HopBoxGameScene",        genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/HopBox.png",
      banner: "res/icon_casual/banner/HopBox.webp", glint: [[133, 34], [241, 76]] },
    // Skewer Sort: game Sort xiên (dòng Goods Sort) theme Halloween, TỰ THIẾT KẾ (50 màn từ bộ sinh tools/ss/gen.js, không
    // clone); chỉ có ở bản dọc. Định danh bên trong (scene, thư mục src/jsGames/SkewerSort, phần CDN, khoá 'ss_profile') là SkewerSort.
    // Bìa + banner portal là bản NOEL quanh năm (anh 09/11 "SkwerSort chọn bản noel"), dù trong game theme vẫn đổi theo lịch.
    { name: "Skewer Sort",      scene: "SkewerSortGameScene",    genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/SkewerSort.png",
      banner: "res/icon_casual/banner/SkewerSort.webp", glint: [[48, 88], [278, 98]] },
    // Super Pipo Run: platformer 32 màn kiểu NES, chỉ có ở bản dọc nhưng CHƠI NGANG (không khai portrait -> runJSGameScene
    // giữ khung ngang 800x500 FIXED_HEIGHT). Định danh bên trong (scene, thư mục src/jsGames/PipoRun, phần CDN, khoá
    // 'pr_profile') là PipoRun.
    { name: "Super Pipo Run",   scene: "PipoRunGameScene",       genre: "Platformer", type: "js", res: "res/icon_casual/PipoRun.png",
      banner: "res/icon_casual/banner/PipoRun.webp", glint: [[95, 70], [330, 130]] },
    // Bomb Knight (trong game: Bomb Knight: Dragon Castle): Dyna Blaster 2D (8 Round x 8 màn, logic dịch nguyên từ bản 3D
    // cũ), chỉ có ở bản dọc nhưng CHƠI NGANG (không khai portrait). Tên HIỂN THỊ là "Bomb Knight" (anh đổi 29/10, bản 3D đã
    // gỡ); định danh bên trong (scene, thư mục src/jsGames/DragonCastle, phần CDN, khoá 'dc_profile') vẫn là DragonCastle.
    { name: "Bomb Knight",      scene: "DragonCastleGameScene",  genre: "Action",     type: "js", res: "res/icon_casual/DragonCastle.png",
      banner: "res/icon_casual/banner/DragonCastle.webp", glint: [[25, 145], [235, 135]] },
    // Street Knuckle: World Tour: đối kháng 1v1 pixel 16-bit (8 võ sĩ + trùm), chỉ có ở bản dọc nhưng CHƠI NGANG (không
    // khai portrait). Định danh bên trong (scene, thư mục src/jsGames/PixelFist, phần CDN, khoá 'pf_profile') là PixelFist.
    { name: "Street Knuckle",   scene: "PixelFistGameScene",     genre: "Fighting",   type: "js", res: "res/icon_casual/PixelFist.png",
      banner: "res/icon_casual/banner/PixelFist.webp", glint: [[100, 100], [310, 150]] },
    // Ludo Beast (trong game: Ludo Beast: Crown Clash; anh đặt 30/10, trước là tên tạm Animal Ludo): cờ cá ngựa 4 phe, người
    // chơi đấu 3 boss, thú nâng cấp có kỹ năng; chỉ có ở bản dọc nhưng CHƠI NGANG (không khai portrait). Định danh bên trong
    // (scene, thư mục src/jsGames/AnimalLudo, phần CDN, khoá 'al_profile') vẫn là AnimalLudo.
    { name: "Ludo Beast",       scene: "AnimalLudoGameScene",    genre: "Board",      type: "js", res: "res/icon_casual/AnimalLudo.png",
      banner: "res/icon_casual/banner/AnimalLudo.webp", glint: [[60, 120], [270, 160]] },
    // Monster Hunter: clone Poke Clash (vCube) dựng lại trên cocos bằng chính art, âm thanh và bố cục gốc;
    // chỉ có ở bản dọc. Tên HIỂN THỊ là "Monster Hunter" (anh 06/11 theo skin SAFARI ADVENTURE; trước là "Monster
    // Catch"), mọi định danh bên trong (scene, thư mục src/jsGames/MonsterHunter, phần CDN, khoá localStorage) là MonsterHunter.
    { name: "Monster Hunter",   scene: "MonsterHunterGameScene", genre: "Arcade",     type: "js", portrait: true, res: "res/icon_casual/MonsterHunter.png",
      banner: "res/icon_casual/banner/MonsterHunter.webp", glint: [[40, 110], [300, 115]] },
    // Tile Tamers (anh 06/11 theo skin mới; trước là "Battle Match"): clone Battle Match 3 (vCube, cùng lõi Poke Clash) dựng
    // lại bằng art / âm thanh / bố cục gốc; chỉ có ở bản dọc. Định danh bên trong (scene, thư mục src/jsGames/BattleMatch,
    // phần CDN, khoá 'bm_profile') là BattleMatch.
    { name: "Tile Tamers",      scene: "BattleMatchGameScene",   genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/BattleMatch.png",
      banner: "res/icon_casual/banner/BattleMatch.webp", glint: [[205, 30], [330, 170]] },
    // Pandoku (anh đổi 01/11/2026, reskin gấu trúc + rừng tre; trước là Meowdoku): clone Meowdoku: Brain Puzzle Games
    // (Oakever, Godot 4) dựng lại bằng art / Spine / âm thanh / bố cục gốc; chỉ có ở bản dọc. Tên HIỂN THỊ là "Pandoku";
    // định danh bên trong (scene, thư mục src/jsGames/Meowdoku, phần CDN, khoá 'md_*', file bìa) là Meowdoku.
    { name: "Pandoku",          scene: "MeowdokuGameScene",      genre: "Puzzle",     type: "js", portrait: true, res: "res/icon_casual/Meowdoku.png",
      banner: "res/icon_casual/banner/Meowdoku.webp", glint: [[85, 75], [300, 70]] },
    // Tên HIỂN THỊ là "Galaxy Shooter"; mọi định danh bên trong (scene, thư mục
    // res, phần CDN, khoá localStorage, sự kiện gw_*) vẫn là GalaxyWing. Đổi cả
    // hai là đổi đường dẫn phần CDN -> mọi máy đã cài coi như game mới và tải lại
    // từ đầu, và mọi ví coin / tiến độ đang lưu theo khoá cũ thành mồ côi.
    { name: "Galaxy Shooter",   scene: "GalaxyWingGameScene",   genre: "Shooter",     type: "js", portrait: true, res: "res/icon_casual/GalaxyWing.png",
      banner: "res/icon_casual/banner/GalaxyWing.webp", glint: [[90, 100], [310, 150]] },
    { name: "Stack",            scene: "StackGameScene",        genre: "Arcade",      type: "js", portrait: true, res: "res/icon_casual/Stack.png",
      banner: "res/icon_casual/banner/Stack.webp", glint: [[50, 130], [195, 92]] },
    { name: "Lines 7x7",        scene: "Lines7GameScene",       genre: "Puzzle",      type: "js", portrait: true, res: "res/icon_casual/Lines7.png",
      banner: "res/icon_casual/banner/Lines7.webp", glint: [[70, 130], [285, 125]] },
    // portrait: bản đồ 200 màn cuộn DỌC và bàn cờ cao tới 11 hàng. Ở khung ngang
    // thì ô cờ bị chiều cao bóp còn hơn nửa cỡ, chữ trên viên không đọc nổi.
    // name "Farm Match" (reskin FARM MATCH, anh 02/11 - trước là "King Match") nhưng
    // scene/thư mục/khoá hồ sơ vẫn là RoyalMatch: đổi tên HIỂN THỊ thôi, đụng vào
    // scene là app cũ ngoài đồng mở không ra màn hình, đụng vào 'rm_profile' là người
    // đang chơi mất sạch tiến độ. Bìa RoyalMatch.png: ông nông dân + chó (Codex).
    { name: "Farm Match",       scene: "RoyalMatchGameScene",   genre: "Puzzle",      type: "js", portrait: true, res: "res/icon_casual/RoyalMatch.png",
      banner: "res/icon_casual/banner/RoyalMatch.webp", glint: [[35, 95], [295, 105]] },
    // portrait: bàn 2048 là hình VUÔNG. Ở khung ngang 800x500 cạnh bàn bị chiều cao
    // chặn xuống còn ~410, tức là hơn nửa bề ngang màn bỏ trống — bản cũ lấp chỗ đó
    // bằng một cột mười một dòng số liệu. Khung dọc 500x800 thì bàn ăn gần trọn bề
    // ngang và HUD gọn về đúng những gì có trong ảnh minh hoạ.
    { name: "2048",             scene: "Game2048GameScene",     genre: "Puzzle",      type: "js", portrait: true, res: "res/icon_casual/Game2048.png",
      banner: "res/icon_casual/banner/Game2048.webp", glint: [[40, 105], [295, 110]] },
    // Tên HIỂN THỊ là "Coin Merge", còn định danh bên trong là PocketSort — nên bìa
    // là res/icon_casual/PocketSort.png, không phải CoinMerge.png. Icon 8-bit vẽ bằng
    // DrawNode trong _CasualGameIcons vẫn nằm đó làm lưới hứng, nhưng từ giờ không
    // còn được dùng vì ô đã có `res`.
    { name: "Coin Merge",       scene: "PocketSortGameScene",   genre: "Puzzle",      type: "js", portrait: true, res: "res/icon_casual/PocketSort.png",
      banner: "res/icon_casual/banner/PocketSort.webp", glint: [[48, 112], [220, 178]] },
    // Flappy Bird bản mới, dựng trên bộ sprite gốc (26 ảnh, gói thành một
    // spritesheet trong res/FlappyBirdHD).
    //
    // Tên hiển thị "Toco Wings" (anh 06/11 theo skin chim toucan; trước là "Flappy Bird"), còn game CŨ (scene
    // FlappyBirdGameScene, dưới trong PixelGames) mang nhãn "Pixel Bird".
    // Hai ô khác game, khác thư mục, khác khoá localStorage, khác bảng điểm.
    { name: "Toco Wings",       scene: "FlappyBirdHDGameScene", genre: "Arcade",      type: "js", portrait: true, res: "res/icon_casual/FlappyBirdHD.png",
      banner: "res/icon_casual/banner/FlappyBirdHD.webp", glint: [[80, 92], [320, 178]] },
    { name: "Block Blast",      scene: "BlockBlastGameScene",   genre: "Puzzle",      type: "js", portrait: true, res: "res/icon_casual/BlockBlast.png",
      banner: "res/icon_casual/banner/BlockBlast.webp", glint: [[40, 82], [355, 170]] },
    { name: "Brick Quest",      scene: "BrickQuestGameScene",   genre: "Puzzle",      type: "js", portrait: true, res: "res/icon_casual/BrickQuest.png",
      banner: "res/icon_casual/banner/BrickQuest.webp", glint: [[50, 90], [320, 175]] },
    // Hai o (test): kenh thu cua portal com.app.test, tai phan CDN games/<Ten>Next (xem cdn-parts.json _comment_next).
    { name: "Brick Quest (test)", scene: "BrickQuestNextScene", genre: "Puzzle",  type: "js", portrait: true, res: "res/icon_casual/BrickQuest.png",
      banner: "res/icon_casual/banner/BrickQuest.webp", glint: [[50, 90], [320, 175]] },
    { name: "Galaxy (test)",      scene: "GalaxyWingNextScene", genre: "Shooter", type: "js", portrait: true, res: "res/icon_casual/GalaxyWing.png",
      banner: "res/icon_casual/banner/GalaxyWing.webp", glint: [[90, 100], [310, 150]] },
    // Onet thì NGANG, dù bản gốc dọc: bàn rộng tới 16 cột, ép vào khung dọc thì ô
    // chỉ còn hơn 20 đơn vị và bấm trượt liên tục. Không khai portrait ở đây nghĩa
    // là GUIs.runJSGameScene giữ nguyên màn ngang.
    { name: "Animal Connect",   scene: "OnetGameScene",         genre: "Match-2",     type: "js", res: "res/icon_casual/Onet.png",
      banner: "res/icon_casual/banner/Onet.webp", glint: [[50, 100], [255, 160]] },
    { name: "Two Cars",         scene: "TwoCarsGameScene",      genre: "Arcade",      type: "js", portrait: true, res: "res/icon_casual/TwoCars.png",
      banner: "res/icon_casual/banner/TwoCars.webp", glint: [[70, 85], [230, 170]] },
    // Minesweeper: bìa ảnh mỏ vàng (anh 06/11, theo skin mới); icon 8-bit DrawNode trong _CasualGameIcons (khoá
    // MinesweeperGameScene) vẫn nằm đó làm lưới hứng nhưng không còn được dùng vì ô đã có `res`.
    { name: "Minesweeper",      scene: "MinesweeperGameScene",  genre: "Strategy",    type: "js", res: "res/icon_casual/Minesweeper.png",
      banner: "res/icon_casual/banner/Minesweeper.webp", glint: [[45, 125], [315, 128]] }
];

// ── 9 game PIXEL, nướng sẵn trong APK ──────────────────────────────────────
// Không mục nào ở đây được khai `cloud: true` trong cdn-parts.json: chạm ô là vào
// game ngay, GUIs.launchJSGame bỏ hẳn đường hỏi CDN cho nhóm này. Không có bìa nên
// GUIs.paintCasualGameIcon vẽ icon 8-bit lên ô, tra theo scene trong _CasualGameIcons.
var PixelGames = [
    // Nhãn "Bros Run" (trước là "Super Mario"). CHỈ đổi chuỗi hiển thị: scene
    // SMGameScene, thư mục src/jsGames/SuperMario, khoá "SuperMario" trong
    // cdn-parts.json và mọi khoá localStorage giữ nguyên.
    { name: "Bros Run",         scene: "SMGameScene",           genre: "Platformer",  type: "js" },
    { name: "Tetris",           scene: "TetrisGameScene",       genre: "Puzzle",      type: "js" },
    { name: "Match Three",      scene: "MatchThreeGameScene",   genre: "Match-3",     type: "js" },
    { name: "Dino Egg Shooter", scene: "DynomiteGameScene",     genre: "Shooter",     type: "js" },
    // Nhãn "Metal Shooter" (trước là "Contra"). Cùng luật với "Bros Run": scene
    // ContraGameScene và khoá "Contra" trong cdn-parts.json giữ nguyên.
    { name: "Metal Shooter",    scene: "ContraGameScene",       genre: "Run & Gun",   type: "js" },
    { name: "Sky Shooter",      scene: "SkyShooterGameScene",   genre: "Shooter",     type: "js" },
    // Nhãn "Pixel Bird", KHÔNG phải "Flappy Bird" nữa: cái tên đó giờ thuộc về
    // game mới bên CasualGames. Chỉ đổi đúng chuỗi hiển thị này — scene, thư mục
    // src/jsGames/FlappyBird, khoá trong cdn-parts.json và khoá localStorage
    // 'fb_best' giữ nguyên hết, đổi là mất sạch kỷ lục của người chơi cũ.
    { name: "Pixel Bird",       scene: "FlappyBirdGameScene",   genre: "Arcade",      type: "js" },
    { name: "Snake",            scene: "SnakeGameScene",        genre: "Arcade",      type: "js" },
    // Nhãn "Pet Link" (trước là "Pokemon Link"). scene phải là AnimalGameScene:
    // KHÔNG có lớp PokemonGameScene nào trong cây mã
    // (src/jsGames/Animal/AnimalGameController.js). Ghi sai tên thì switch trong
    // _runJSScene rơi hết các case và ô này chạm vào không có gì xảy ra.
    { name: "Pet Link",         scene: "AnimalGameScene",       genre: "Puzzle",      type: "js" }
];

// ── GAME BÀI, toàn bộ nằm trên cloud ───────────────────────────────────────
// Cùng luật với CasualGames: mỗi ô phải có một mục `cloud: true` trong
// cdn-parts.json, không thì nó lại bị đóng vào APK.
//
// Nhóm này KHÔNG nằm trong CasualGames và sẽ không bao giờ nằm: 21 game casual
// đã đóng băng từ 08/09/2026, còn nhóm bài thì đang làm. Trộn hai nhóm là mỗi
// lần sửa một game bài lại phải cân nhắc có làm hỏng bản live hay không.
//
// Ba ô đầu chọn theo số đo thị trường Mỹ (docs/CARD-GAMES/00-TONG-QUAN.md §2):
// hai game solitaire chơi một mình (không cần bot, lên hàng nhanh nhất) rồi tới
// Gin Rummy (game bài đối kháng dễ hiểu nhất trong bảy game còn lại).
//
// portrait: Klondike và TriPeaks là game bài DỌC — bàn Klondike có bảy cột xếp
// chồng xuống dưới, bàn TriPeaks có ba ngọn tháp cao bốn tầng cộng dải nọc. Ép
// vào khung ngang 800x500 thì cột bị chiều cao chặn và lá dưới cùng bị tràn ra
// khỏi màn. Gin Rummy thì NGANG: hai tay bài mười lá xếp thành hàng, cộng nọc và
// bãi thải ở giữa — cần bề ngang, không cần bề cao.
//
// Tên hiển thị "Solitaire" thay vì "Klondike": ở Mỹ "Solitaire" LÀ Klondike với
// người chơi thường, còn "Klondike" là chữ chỉ dân chơi bài mới biết. Mọi định
// danh bên trong (scene KlondikeGameScene, thư mục src/jsGames/Klondike, khoá
// "Klondike" trong cdn-parts.json) giữ nguyên chữ Klondike — đúng luật đổi tên
// đã ghi ở khối trên.
var CardGames = [
    // 15/09 (anh chot thu tu): Gin Rummy, Pusoy, Pusoy Dos, Tongits, Tonk, Poker,
    // Hearts, Spades, Solitaire, TriPeaks. Ghi chu tung game giu nguyen ben duoi.
    { name: "Gin Rummy",        scene: "GinRummyGameScene",     genre: "Cards",       type: "js", res: "res/icon_casual/GinRummy.png",
      banner: "res/icon_casual/banner/GinRummy.webp", glint: [[105, 70], [316, 77]] },
    // Pusoy (Chinese Poker) chia 13 lá thành ba chi 3-5-5, bốn người. NGANG vì lúc
    // lật bài phải bày BỐN cột ba hàng cạnh nhau — bề ngang là chiều duy nhất đủ
    // chỗ cho bốn cột; xếp dọc thì mỗi cột còn 125 điểm, không đọc nổi hạng bài.
    { name: "Pusoy",            scene: "PusoyGameScene",        genre: "Cards",       type: "js", res: "res/icon_casual/Pusoy.png",
      banner: "res/icon_casual/banner/Pusoy.webp", glint: [[84, 133], [277, 137]] },
    // Pusoy Dos (Big Two Philippines): 4 nguoi, danh bo cao hon hoac pass, ai het
    // bai truoc thang. NGANG, vo Tongits Go nhu ba game tren.
    { name: "Pusoy Dos",        scene: "PusoyDosGameScene",     genre: "Cards",       type: "js", res: "res/icon_casual/PusoyDos.png",
      banner: "res/icon_casual/banner/PusoyDos.webp", glint: [[105, 116], [288, 119]] },
    // Tongits là rummy Philippines, BA người. NGANG: ba ghế quanh bàn cộng khu bộ
    // đã hạ nằm giữa — cần bề ngang. Cùng lý do Gin Rummy và Tonk không portrait.
    { name: "Tongits",          scene: "TongitsGameScene",      genre: "Cards",       type: "js", res: "res/icon_casual/Tongits.png",
      banner: "res/icon_casual/banner/Tongits.webp", glint: [[88, 119], [326, 126]] },
    { name: "Tonk",             scene: "TonkGameScene",         genre: "Cards",       type: "js", res: "res/icon_casual/Tonk.png",
      banner: "res/icon_casual/banner/Tonk.webp", glint: [[105, 81], [288, 91]] },
    // Poker (Texas Hold'em) voi bot: 2 la tay, 5 la chung, bon vong cuoc. NGANG.
    { name: "Poker",            scene: "PokerGameScene",        genre: "Cards",       type: "js", res: "res/icon_casual/Poker.png",
      banner: "res/icon_casual/banner/Poker.webp", glint: [[123, 126], [274, 130]] },
    // Hearts là game ĂN VÒNG NGƯỢC: ăn vòng là bị PHẠT, điểm thấp nhất thắng.
    // NGANG, cùng lý do Spades — bốn người ngồi bốn phía.
    { name: "Hearts",           scene: "HeartsGameScene",       genre: "Cards",       type: "js", res: "res/icon_casual/Hearts.png",
      banner: "res/icon_casual/banner/Hearts.webp", glint: [[112, 88], [316, 91]] },
    // Spades là game ĂN VÒNG đầu tiên (có đồng đội, có cược). NGANG: bốn người
    // ngồi bốn phía nên bàn cần bề ngang, không cần bề cao — cùng lý do Gin Rummy
    // và Tonk không có `portrait`.
    { name: "Spades",           scene: "SpadesGameScene",       genre: "Cards",       type: "js", res: "res/icon_casual/Spades.png",
      banner: "res/icon_casual/banner/Spades.webp", glint: [[77, 165], [267, 168]] },
    { name: "Solitaire",        scene: "KlondikeGameScene",     genre: "Cards",       type: "js", portrait: true, res: "res/icon_casual/Klondike.png",
      banner: "res/icon_casual/banner/Klondike.webp", glint: [[28, 32], [291, 39]] },
    { name: "TriPeaks",         scene: "TriPeaksGameScene",     genre: "Cards",       type: "js", portrait: true, res: "res/icon_casual/TriPeaks.png",
      banner: "res/icon_casual/banner/TriPeaks.webp", glint: [[151, 63], [333, 67]] }
];

/**
 * Bảng TRA CỨU mọi game casual, không phải danh sách hiển thị.
 *
 * Không màn nào vẽ nguyên mảng này: tab CASUAL vẽ CasualGames, hai màn chưa mở
 * khoá vẽ PixelGames. Nó tồn tại cho những chỗ chỉ có TÊN SCENE trong tay và cần
 * tra ngược ra mục game — GUIs.runJSGameScene (cờ `portrait`) và GUIs._runJSScene
 * (`name` -> tên sự kiện analytics). Hai chỗ đó phải thấy được CẢ HAI nhóm.
 */
// Hai ô "(test)" (scene *NextScene) là kênh thử của portal com.app.test. Bản app
// khác không được thấy chúng: ô hiện chữ "(test)" trước mặt người dùng thật, và chạm
// vào là tải phần games/<Ten>Next đang dở. Lọc theo chuỗi package nướng cứng
// (NativeUtils.js trong jsList, nạp trước file này), không theo getPackageName()
// để bản đóng gói lại không mở được kênh thử.
if (NativeUtils.getPackageNameJS() !== "com.app.test") {
    CasualGames = CasualGames.filter(function (g) { return !/NextScene$/.test(g.scene); });
}
// Ô game web chỉ hiện khi APK có WebGameActivity. Danh sách này đi qua CDN tới cả APK
// cũ; ở đó chạm ô là gọi một hàm Java không tồn tại.
if (!NativeUtils.hasWebGame()) {
    CasualGames = CasualGames.filter(function (g) { return g.type !== "web"; });
}
// Game đang dev chỉ có phần CDN <Tên>_dev, mà chỉ 2 app test (CdnUpdater.DEV_PKGS) tải bản _dev: bản app khác (store dựng
// từ nhánh này) không được thấy ô, chạm vào là tải hụt cdn/games/<Tên>/ (404). Lên bản live thì gỡ tên khỏi DEV_ONLY.
var DEV_ONLY_SCENES = ["SweetDashGameScene", "AtticStashGameScene", "JokerArcadeGameScene"];   // anh 17/12: Attic Stash / Joker Arcade / Gummy Rush dang dev; Manor (live v6) + Chick Carton (HopBox live v3) hien o
if (["com.app.test", "com.app.test.portrait"].indexOf(NativeUtils.getPackageNameJS()) < 0) {
    CasualGames = CasualGames.filter(function (g) { return DEV_ONLY_SCENES.indexOf(g.scene) < 0; });
}
var CasualGameList = CasualGames.concat(PixelGames).concat(CardGames);
