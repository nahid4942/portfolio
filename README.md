https://nahid4942.github.io/portfolio/ link 

## 3D Portfolio City (`city.html`)

A drivable low-poly city built from the same portfolio data as `index.html`.

- **Districts = sections.** Every section switched on in the admin **Sections** tab becomes a district, in the same order. Custom sections work too: each `Title | Description | Link` line becomes a building.
- **Buildings = entries.** Projects, demos, research, datasets, skills, courses, testimonials, metrics, GitHub repositories, Codeforces and LeetCode each become a building. Downtown always holds the HQ, Blog, Portfolio and Contact buildings.
- **Height means something.** GitHub repo towers grow with commit count (log scale). Projects grow with tech-stack size, skills with tag count, and Codeforces/LeetCode with rating and problems solved.
- **Garage doors and screens.** Drive up to a garage door: it rolls open and the big screen in front of the building shows the details. Press `E` to open the main link.
- **Park inside.** Drive through the open door into the garage bay and stop: the camera swings to the screen so you can read it. Reverse out to drive on.
- **Fuel.** The tank drains as you drive (boosting burns more). Stop beside a pump at a ⛽ station to refuel. With an empty tank the car only crawls, and `R` tows you to the nearest station.
- **Service Center.** A district with a ☕ drive-thru café (each coffee gives a short boost: acceleration, top speed or fuel economy) and 🅿 My Garage, where a turntable lets you pick a car (sedan, sports coupe, SUV, pickup, camper van, taxi) and paint. Cars are low-poly with rounded bodies, glass cabins and spinning wheels; city traffic also has buses, box trucks, police cars and an ambulance. `V` opens the same menu anywhere. Your car, fuel and night setting are saved in localStorage.
- **Workspace café.** The Service Center has a two-storey glass café that is also your workspace (💻 on the map). Walk in through the front door: order at the counter (`E`), sit at a table, visit your office with your name on the monitors, take the stairs up to the coworking floor and out to the roof terrace with string lights. Baristas, a baker, customers and coworkers are inside.
- **City life.** Blocky people with faces, hair styles, skirts, bags and kids walk, jog, walk dogs, chat, check their phones and sit on benches. Workers in their district's colors stand outside each building and chat about what it holds (its title, stats and tags) in speech bubbles. Some walk up to the café counter, get a cup and sit down on the patio to drink it. Scared pedestrians shout at reckless drivers, and if you hit one, they stay down.
- **Traffic lights.** Every junction with three or more roads has signals that cycle green, amber and red. Traffic stops at red. There are no red-light or parking fines.
- **Train.** A railway loops around the city with four stations: Central and Farmland (south), Parkside and North (north). On foot, wait at the platform edge while the train is in and press `E` to pick a destination; tickets cost $2 a stop. Each station has a car park.
- **Farms.** South of the railway are four farms with a farmhouse, red barn and silos, crop fields (wheat, corn, cabbage, sunflowers, lavender), fenced pastures with cows and sheep, and a tractor at work. You can see them from the train and on the map.
- **On foot.** `F` gets you out of the car and back in. Walk around, order at the café's walk-up counter (`E`) and sit at a patio table. Leave the car wherever you like: a garage bay, a marked parking space, a station car park or the road.
- **Money.** You start with $100. Fuel, coffee, food, train tickets, tows and fines cost money. Pick the taxi in My Garage and press `T` (or 🚕) to take taxi jobs: follow the green beam to the passenger, then the gold beam to their stop. Faster trips earn tips; crashes cost stars and money.
- **Police.** Crashes never damage the car. Hitting a pedestrian or crashing into another car sends a police car after you for 60 seconds. If it catches you while you're slow, you pay a $10 fine.
- **Secret room.** The admin **Secret room 💗** tab sets up a hidden room under the HQ building, behind a small door with a heart on its side. A ginger cat naps on a cushion there (press `E` to pet it; its name is set in the same tab). The room holds a letter, photos, an "our story" board, a jar of reasons and a music box tune. Everything is encrypted in the browser (PBKDF2 + AES-GCM) with a password before it is saved. The password is never stored, so the content can only be read by someone who knows it.
- **Mountain and lakes.** East of the city a road crosses the railway at a level crossing (the gates close when a train comes) and climbs a pine-covered mountain to a summit viewpoint. Stop there, or use the coin binoculars on foot, to look back over the city with district labels (`A`/`D` to pan). There are two lakes with ducks, a pier, a rowboat and lakeside benches. Both places are on the map's fast-travel list and are taxi destinations.
- **Cats and dogs.** Cats and dogs roam the sidewalks, nap on benches and run from cars. Walk up and press `E` to pet one.
- **Agent District.** Eight blocks for agent offices. Block 1 has four walk-in buildings (Code Lab, Data Observatory, Design Studio, Research Library), each with its own exterior, interior and three agents skilled in one subject each. Walk up to an agent and press `E`. Block 2 has two large halls, the BackpackerGo Office (marketing, meeting room with six judges, trip operations, sales and content) and the Analytics Studio (research, data cleaning, analytics). Blocks 3-8 are fenced plots for later.

Press `J` (or 📋) to give any office a task. Its agents leave their break, work at their desks, carry the file to the next one, and the last walks the report to the shelf in the Workspace Café, where `E` opens it. The work is simulated: no AI is called.

The game opens in a diorama view, a compact isometric look at the city; `C` switches to the driver and chase views.

The map is a stylised Uttara, Dhaka: each portfolio district is a sector, with its buildings spread among homes around Uttara Lake and the main roads.

For directions, open the map (`M`), pick **From** and **To** and follow the blue line, the arrows on the road and the turn hints.

Green Village has a farmers market (press `E` at a stall to buy), small shops, orchards and a duck pond.

Earn money as a taxi driver or as a server at the Workspace Café; the cash counter in the Bank lends it (`city/bank.js`, checked by `node city/bank.test.mjs`).

Market Street hospital, bank, super market, barber shop and police station can be walked into; Maple Residences adds three blocks of colourful brick townhouses (`city/homes.js`).

Every building has a kerbside parking bay, and `F` beside any parked car drives it away. `E` at a building opens its reception and lounge, where the big screen shows that project (or commits per repository for GitHub). Offices, shops and the café also have a garage. South of the city a road leads through the farmland to Green Village and Arshee's house; north, through the pine forest to Everest base camp and the expedition game (`city/everest.js`, rules checked by `node city/everest.test.mjs`).
- **Market Street.** Hospital, bank, food market, hotel, barber, flower shop, police station and a walk-in burger restaurant where you can order and sit.
- **Sound and radio.** All sound is generated in the browser: engine, horn (`G` or 📯), crashes, the train, the crossing bell, and outside ambience (city hum, birds by day, crickets at night, wind on the mountain, water by the lakes). `Q` (or 📻) cycles five radio stations in the car: lo-fi, synthwave, jazz, classical and a news station that reads your portfolio headlines aloud. 🔊 mutes everything.
- **Night mode.** `N` (or 🌙) switches to night: lit windows, street lamps, glowing signs, headlights, stars and a moon.
- **Admin control.** In **Sections**, the "City:" dropdown sets a district's building style (offices, glass towers, skyscrapers, shops, houses). The highlight color sets the district color. New content appears in the city on the next visit, with no rebuild needed.
- **Live data.** Portfolio content comes from the Apps Script backend (`data.js`). GitHub, Codeforces and LeetCode stats are fetched in the visitor's browser. GitHub commit counts are cached for 6 hours in localStorage to stay inside the API rate limit.

Code lives in `city/`: `sectors.js` (data to districts), `world.js` (layout and geometry), `textures.js` (canvas signs and screens), `people.js` (pedestrians), `workspace.js` (the workspace café), `places.js` (Market Street, the restaurant and the agent offices), `farms.js` (farmland), `traffic.js` (signals, traffic, police), `train.js` (railway and stations), `taxi.js` (taxi jobs), `terrain.js` (mountain, road and lake layout), `nature.js` (terrain, lakes, crossing and viewpoint), `animals.js` (cats and dogs), `audio.js` (procedural sound and radio), `secret.js` (the hidden room), `main.js` (driving, on foot, money, damage, services, night, cameras, HUD). Three.js r171 is vendored in `city/vendor/` (MIT).
