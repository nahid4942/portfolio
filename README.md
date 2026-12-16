https://nahid4942.github.io/portfolio/ link 

## 3D Portfolio City (`city.html`)

A drivable low-poly city built from the same portfolio data as `index.html`.

- **Districts = sections.** Every section switched on in the admin **Sections** tab becomes a district, in the same order. Custom sections work too: each `Title | Description | Link` line becomes a building.
- **Buildings = entries.** Projects, demos, research, datasets, skills, courses, testimonials, metrics, GitHub repositories, Codeforces and LeetCode each become a building. Downtown always holds the HQ, Blog, Portfolio and Contact buildings.
- **Height means something.** GitHub repo towers grow with commit count (log scale). Projects grow with tech-stack size, skills with tag count, and Codeforces/LeetCode with rating and problems solved.
- **Garage doors and screens.** Drive up to a garage door: it rolls open and the big screen in front of the building shows the details. Press `E` to open the main link.
- **Park inside.** Drive through the open door into the garage bay and stop: the camera swings to the screen so you can read it. Reverse out to drive on.
- **Fuel.** The tank drains as you drive (boosting burns more). Stop beside a pump at a ⛽ station to refuel. With an empty tank the car only crawls, and `R` tows you to the nearest station.
- **Service Center.** A district with a ☕ drive-thru café (each coffee gives a short boost: acceleration, top speed or fuel economy) and 🅿 My Garage, where a turntable lets you pick a car (sedan, sports coupe, SUV, pickup, camper van, taxi) and paint. `V` opens the same menu anywhere. Your car, fuel and night setting are saved in localStorage.
- **City life.** Pedestrians walk, jog, walk dogs, chat, check their phones and sit on benches. Some walk up to the café counter, get a cup and sit down on the patio to drink it. Scared pedestrians shout at reckless drivers, and if you hit one, they stay down.
- **Traffic lights.** Every junction with three or more roads has signals that cycle green, amber and red. Traffic stops at red. Red-light cameras fine you if you drive through on red.
- **Train.** A railway loops around the city with Central Station (south) and North Station (north). On foot, wait at the platform edge and press `E` to buy a ticket and ride to the next station. Each station has a car park.
- **On foot.** `F` gets you out of the car and back in. Walk around, order at the café's walk-up counter (`E`) and sit at a patio table. Leave the car in a garage bay, a marked parking space or a station car park: cars left on the road get a parking ticket.
- **Money.** You start with $100. Fuel, coffee, train tickets, repairs, tows and fines cost money. Pick the taxi in My Garage and press `T` (or 🚕) to take taxi jobs: follow the green beam to the passenger, then the gold beam to their stop. Faster trips earn tips; crashes cost stars and money.
- **Damage and police.** Crashes dent the car and lower its health. A wrecked car needs a tow (`R`), and My Garage repairs it. Hitting a pedestrian or crashing into another car sends a police car after you for 60 seconds. If it catches you while you're slow, you pay a fine.
- **Secret room.** The admin **Secret room 💗** tab sets up a hidden room under the HQ building, behind a small door with a heart on its side. It holds a letter, photos, an "our story" board, a jar of reasons and a music box tune. Everything is encrypted in the browser (PBKDF2 + AES-GCM) with a password before it is saved. The password is never stored, so the content can only be read by someone who knows it.
- **Night mode.** `N` (or 🌙) switches to night: lit windows, street lamps, glowing signs, headlights, stars and a moon.
- **Admin control.** In **Sections**, the "City:" dropdown sets a district's building style (offices, glass towers, skyscrapers, shops, houses). The highlight color sets the district color. New content appears in the city on the next visit, with no rebuild needed.
- **Live data.** Portfolio content comes from the Apps Script backend (`data.js`). GitHub, Codeforces and LeetCode stats are fetched in the visitor's browser. GitHub commit counts are cached for 6 hours in localStorage to stay inside the API rate limit.

Code lives in `city/`: `sectors.js` (data to districts), `world.js` (layout and geometry), `textures.js` (canvas signs and screens), `people.js` (pedestrians), `traffic.js` (signals, traffic, police), `train.js` (railway and stations), `taxi.js` (taxi jobs), `secret.js` (the hidden room), `main.js` (driving, on foot, money, damage, services, night, cameras, HUD). Three.js r171 is vendored in `city/vendor/` (MIT).
