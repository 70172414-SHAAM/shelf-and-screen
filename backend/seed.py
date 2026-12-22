import json
from flask import Flask
from sqlalchemy import func, select

from config import Config
from models import MediaItem, db

SEED_ITEMS = [
    # --- BOOKS (18) ---
    {
        "media_type": "book",
        "external_id": "notes-from-underground-1864",
        "title": "Notes from Underground",
        "creator": "Fyodor Dostoevsky",
        "release_year": 1864,
        "synopsis": "A bitter, hyper-conscious unnamed former civil servant delivers a raw monologue from beneath St. Petersburg society, tearing apart rationalism, pride, and human alienation.",
        "genres": ["Classic", "Philosophical Fiction", "Psychological"],
        "vibe_tags": ["existential dread", "unreliable narrator", "late-night spiral", "solitude", "bleak", "psychological", "2am thoughts"],
    },
    {
        "media_type": "book",
        "external_id": "crime-and-punishment-1866",
        "title": "Crime and Punishment",
        "creator": "Fyodor Dostoevsky",
        "release_year": 1866,
        "synopsis": "An impoverished student convinces himself a crime can be justified by grand logic, only to unravel under feverish guilt, cat-and-mouse interrogation, and moral reckoning.",
        "genres": ["Classic", "Psychological Thriller", "Philosophical Fiction"],
        "vibe_tags": ["guilt", "moral decay", "fever dream", "psychological", "cat and mouse", "brooding", "existential dread"],
    },
    {
        "media_type": "book",
        "external_id": "white-nights-1848",
        "title": "White Nights",
        "creator": "Fyodor Dostoevsky",
        "release_year": 1848,
        "synopsis": "Over four luminous sleepless nights in St. Petersburg, a lonely dreamer meets a heartbroken woman waiting on a bridge and falls into a tender, bittersweet longing.",
        "genres": ["Classic", "Romance", "Novella"],
        "vibe_tags": ["slow-burn heartbreak", "yearning", "sleepless city", "rainy melancholy", "soft loneliness", "bittersweet", "night walk"],
    },
    {
        "media_type": "book",
        "external_id": "the-metamorphosis-1915",
        "title": "The Metamorphosis",
        "creator": "Franz Kafka",
        "release_year": 1915,
        "synopsis": "A traveling salesman wakes up transformed into a monstrous insect and discovers how quickly his family's affection evaporates once he stops being useful.",
        "genres": ["Classic", "Absurdist Fiction", "Novella"],
        "vibe_tags": ["alienation", "absurdist", "claustrophobic", "quiet horror", "burnout", "existential dread", "surreal"],
    },
    {
        "media_type": "book",
        "external_id": "the-trial-1925",
        "title": "The Trial",
        "creator": "Franz Kafka",
        "release_year": 1925,
        "synopsis": "A bank clerk is arrested one morning for an unspecified crime and trapped inside an endless, labyrinthine bureaucracy where logic offers no escape.",
        "genres": ["Classic", "Absurdist Fiction", "Philosophical Fiction"],
        "vibe_tags": ["paranoia", "absurdist", "bureaucratic nightmare", "claustrophobic", "surreal", "helplessness", "dark"],
    },
    {
        "media_type": "book",
        "external_id": "the-stranger-1942",
        "title": "The Stranger",
        "creator": "Albert Camus",
        "release_year": 1942,
        "synopsis": "An emotionally detached man in Algiers drifts through blinding sunlight, routine, and a senseless act of violence before confronting an indifferent universe.",
        "genres": ["Classic", "Philosophical Fiction", "Existentialism"],
        "vibe_tags": ["emotional numbness", "absurdist", "sun-bleached bleak", "existential dread", "detached", "sparse", "solitude"],
    },
    {
        "media_type": "book",
        "external_id": "the-plague-1947",
        "title": "The Plague",
        "creator": "Albert Camus",
        "release_year": 1947,
        "synopsis": "When an epidemic seals off the coastal town of Oran, ordinary residents wrestle with exile, grief, denial, and quiet solidarity inside a locked world.",
        "genres": ["Classic", "Philosophical Fiction", "Historical Drama"],
        "vibe_tags": ["quiet resilience", "isolation", "moral weight", "slow burn", "existential", "humane", "somber"],
    },
    {
        "media_type": "book",
        "external_id": "no-longer-human-1948",
        "title": "No Longer Human",
        "creator": "Osamu Dazai",
        "release_year": 1948,
        "synopsis": "Through three haunting notebooks, a man who feels terrified of other human beings hides behind forced clowning as he drifts into self-destruction and detachment.",
        "genres": ["Classic", "Psychological Fiction", "Literary Fiction"],
        "vibe_tags": ["bleak", "alienation", "confessional", "unreliable narrator", "self-destruction", "quiet despair", "2am thoughts"],
    },
    {
        "media_type": "book",
        "external_id": "1984-1949",
        "title": "1984",
        "creator": "George Orwell",
        "release_year": 1949,
        "synopsis": "Under ceaseless surveillance in a grey totalitarian state, a records clerk begins keeping a forbidden diary and risks everything for private truth and love.",
        "genres": ["Dystopian", "Sci-Fi", "Classic"],
        "vibe_tags": ["paranoia", "oppressive", "dystopian", "surveillance", "bleak", "rebellion", "cold concrete"],
    },
    {
        "media_type": "book",
        "external_id": "the-picture-of-dorian-gray-1890",
        "title": "The Picture of Dorian Gray",
        "creator": "Oscar Wilde",
        "release_year": 1890,
        "synopsis": "A charismatic young man stays forever unblemished while his hidden portrait absorbs every cruelty, obsession, and secret sin he commits.",
        "genres": ["Gothic", "Classic", "Philosophical Fiction"],
        "vibe_tags": ["dark academia", "decadent", "moral decay", "gothic", "obsessive", "sharp wit", "double life"],
    },
    {
        "media_type": "book",
        "external_id": "anna-karenina-1878",
        "title": "Anna Karenina",
        "creator": "Leo Tolstoy",
        "release_year": 1878,
        "synopsis": "Across glittering Russian high society and quiet country estates, passion, societal cruelty, grief, and a search for honest meaning collide over two parallel lives.",
        "genres": ["Classic", "Literary Fiction", "Romance"],
        "vibe_tags": ["sweeping tragedy", "slow-burn heartbreak", "winter light", "psychological", "moral tension", "lush", "epic"],
    },
    {
        "media_type": "book",
        "external_id": "waiting-for-godot-1953",
        "title": "Waiting for Godot",
        "creator": "Samuel Beckett",
        "release_year": 1953,
        "synopsis": "Two weary companions trade dark humor, arguments, and fleeting hope beside a barren tree as they wait endlessly for someone who may never arrive.",
        "genres": ["Absurdist Drama", "Classic", "Play"],
        "vibe_tags": ["absurdist", "dark humor", "minimalist", "existential dread", "liminal", "bleak comedy", "waiting"],
    },
    {
        "media_type": "book",
        "external_id": "stoner-1965",
        "title": "Stoner",
        "creator": "John Williams",
        "release_year": 1965,
        "synopsis": "A Missouri farm boy discovers literature and quietly endures an unremarkable career, a cold marriage, and small hidden joys across one deeply felt lifetime.",
        "genres": ["Literary Fiction", "Classic", "Drama"],
        "vibe_tags": ["quiet ache", "campus melancholy", "bittersweet", "restrained", "life reflection", "autumn", "understated"],
    },
    {
        "media_type": "book",
        "external_id": "norwegian-wood-1987",
        "title": "Norwegian Wood",
        "creator": "Haruki Murakami",
        "release_year": 1987,
        "synopsis": "Hearing an old Beatles song pulls a man back to late-1960s Tokyo, where grief, first love, vinyl records, and drifting students haunt his coming of age.",
        "genres": ["Literary Fiction", "Romance", "Coming of Age"],
        "vibe_tags": ["rainy melancholy", "nostalgic", "vinyl mood", "slow-burn heartbreak", "dreamy loneliness", "coming of age", "night walk"],
    },
    {
        "media_type": "book",
        "external_id": "the-secret-history-1992",
        "title": "The Secret History",
        "creator": "Donna Tartt",
        "release_year": 1992,
        "synopsis": "An outsider joins an aloof classics clique at a snowy New England college, where obsessive aestheticism tips into a chilling secret and creeping paranoia.",
        "genres": ["Dark Academia", "Psychological Thriller", "Literary Fiction"],
        "vibe_tags": ["dark academia", "autumn", "moral decay", "unreliable narrator", "obsessive", "snowy mystery", "slow burn"],
    },
    {
        "media_type": "book",
        "external_id": "piranesi-2020",
        "title": "Piranesi",
        "creator": "Susanna Clarke",
        "release_year": 2020,
        "synopsis": "Inside an infinite marble House filled with statues and crashing indoor tides, a gentle journal-keeper gradually uncovers unsettling cracks in his memory.",
        "genres": ["Fantasy", "Mystery", "Speculative Fiction"],
        "vibe_tags": ["liminal", "dreamlike", "solitude", "mind-bending puzzle", "wonder", "rainy cozy", "quiet mystery"],
    },
    {
        "media_type": "book",
        "external_id": "project-hail-mary-2021",
        "title": "Project Hail Mary",
        "creator": "Andy Weir",
        "release_year": 2021,
        "synopsis": "An amnesiac science teacher wakes up alone aboard a deep-space ship and must piece together his mission to save Earth through ingenuity and an unexpected bond.",
        "genres": ["Sci-Fi", "Adventure", "Thriller"],
        "vibe_tags": ["hopeful sci-fi", "problem solving", "cosmic scale", "found friendship", "page-turner", "clever", "uplifting"],
    },
    {
        "media_type": "book",
        "external_id": "flowers-for-algernon-1966",
        "title": "Flowers for Algernon",
        "creator": "Daniel Keyes",
        "release_year": 1966,
        "synopsis": "Written as progress reports, an experimental procedure lifts a kind man's intellect to genius height before forcing him to confront loneliness and fragile impermanence.",
        "genres": ["Sci-Fi", "Classic", "Psychological Fiction"],
        "vibe_tags": ["heartbreaking", "confessional", "emotional gut punch", "isolation", "empathy", "bittersweet", "existential"],
    },

    # --- MOVIES (22) ---
    {
        "media_type": "movie",
        "external_id": "se7en-1995",
        "title": "Se7en",
        "creator": "David Fincher",
        "release_year": 1995,
        "synopsis": "In a perpetually rain-soaked city, a retiring detective and an impulsive rookie track a meticulous killer staging murders after the seven deadly sins.",
        "genres": ["Thriller", "Crime", "Mystery"],
        "vibe_tags": ["rainy neo-noir", "bleak", "moral decay", "dread", "grim detective", "obsessive", "gut punch"],
    },
    {
        "media_type": "movie",
        "external_id": "before-sunrise-1995",
        "title": "Before Sunrise",
        "creator": "Richard Linklater",
        "release_year": 1995,
        "synopsis": "Two strangers jump off a train in Vienna and spend one electric night wandering cobblestone streets, talking honestly about love, time, and life before dawn.",
        "genres": ["Romance", "Drama", "Indie"],
        "vibe_tags": ["late-night cozy", "wanderlust", "deep conversation", "yearning", "bittersweet", "night walk", "tender"],
    },
    {
        "media_type": "movie",
        "external_id": "in-the-mood-for-love-2000",
        "title": "In the Mood for Love",
        "creator": "Wong Kar-wai",
        "release_year": 2000,
        "synopsis": "In 1962 Hong Kong, two neighbors suspect their spouses of infidelity and form an achingly restrained bond across rain-slicked alleys, cigarette smoke, and unspoken glances.",
        "genres": ["Romance", "Drama", "Arthouse"],
        "vibe_tags": ["rainy neon melancholy", "yearning", "slow-burn heartbreak", "lush", "restrained", "night walk", "nostalgic"],
    },
    {
        "media_type": "movie",
        "external_id": "spirited-away-2001",
        "title": "Spirited Away",
        "creator": "Hayao Miyazaki",
        "release_year": 2001,
        "synopsis": "After wandering into a mysterious bathhouse realm for spirits, a frightened young girl must work bravely to free her transformed parents and remember her own name.",
        "genres": ["Animation", "Fantasy", "Adventure"],
        "vibe_tags": ["late-night cozy", "dreamlike", "wonder", "nostalgic", "rainy cozy", "coming of age", "magical"],
    },
    {
        "media_type": "movie",
        "external_id": "amelie-2001",
        "title": "Amélie",
        "creator": "Jean-Pierre Jeunet",
        "release_year": 2001,
        "synopsis": "An imaginative Parisian waitress decides to secretly orchestrate tiny moments of happiness for the strangers around her while nervously dodging love herself.",
        "genres": ["Romance", "Comedy", "Indie"],
        "vibe_tags": ["late-night cozy", "whimsical", "warm nostalgia", "soft loneliness", "quirky", "uplifting", "comfort watch"],
    },
    {
        "media_type": "movie",
        "external_id": "mulholland-drive-2001",
        "title": "Mulholland Drive",
        "creator": "David Lynch",
        "release_year": 2001,
        "synopsis": "An aspiring actress helps an amnesiac survivor piece together a Hollywood mystery that dissolves into shifting identities, nocturnal dread, and shattered dreams.",
        "genres": ["Mystery", "Surreal", "Thriller"],
        "vibe_tags": ["fever dream", "mind-bending puzzle", "surreal", "unreliable narrator", "nocturnal dread", "obsessive", "neon"],
    },
    {
        "media_type": "movie",
        "external_id": "city-of-god-2002",
        "title": "City of God",
        "creator": "Fernando Meirelles",
        "release_year": 2002,
        "synopsis": "Growing up inside Rio de Janeiro's turbulent favelas, a boy armed with a camera documents how ambition, poverty, and sudden violence reshape everyone around him.",
        "genres": ["Crime", "Drama", "Coming of Age"],
        "vibe_tags": ["kinetic", "gritty", "raw energy", "tragic", "coming of age", "unflinching", "electric"],
    },
    {
        "media_type": "movie",
        "external_id": "oldboy-2003",
        "title": "Oldboy",
        "creator": "Park Chan-wook",
        "release_year": 2003,
        "synopsis": "Imprisoned without explanation for fifteen years and abruptly released onto a rooftop, a desperate man races against a five-day clock to uncover why.",
        "genres": ["Thriller", "Mystery", "Action"],
        "vibe_tags": ["relentless", "mind-bending puzzle", "dark revenge", "bleak", "fever dream", "gut punch", "psychological"],
    },
    {
        "media_type": "movie",
        "external_id": "lost-in-translation-2003",
        "title": "Lost in Translation",
        "creator": "Sofia Coppola",
        "release_year": 2003,
        "synopsis": "Jet-lagged in neon-drenched Tokyo, a fading movie star and a lonely newlywed wander karaoke bars and quiet hotel lounges sharing brief, unforced warmth.",
        "genres": ["Drama", "Romance", "Indie"],
        "vibe_tags": ["rainy neon melancholy", "soft loneliness", "jet-lagged", "sleepless city", "bittersweet", "night walk", "understated"],
    },
    {
        "media_type": "movie",
        "external_id": "eternal-sunshine-2004",
        "title": "Eternal Sunshine of the Spotless Mind",
        "creator": "Michel Gondry",
        "release_year": 2004,
        "synopsis": "After a painful breakup, a shy man discovers his ex erased him from her memory and undergoes the same procedure—only to desperately hide her inside his own mind.",
        "genres": ["Romance", "Sci-Fi", "Drama"],
        "vibe_tags": ["slow-burn heartbreak", "dreamlike", "winter light", "nostalgic", "bittersweet", "mind-bending puzzle", "emotional gut punch"],
    },
    {
        "media_type": "movie",
        "external_id": "the-prestige-2006",
        "title": "The Prestige",
        "creator": "Christopher Nolan",
        "release_year": 2006,
        "synopsis": "Two rival Victorian magicians lock themselves into an escalating duel to craft the ultimate illusion, trading humanity, trust, and identity for perfection.",
        "genres": ["Mystery", "Sci-Fi", "Thriller"],
        "vibe_tags": ["mind-bending puzzle", "obsessive", "double life", "dark academia", "clever", "twist", "rivalry"],
    },
    {
        "media_type": "movie",
        "external_id": "the-lives-of-others-2006",
        "title": "The Lives of Others",
        "creator": "Florian Henckel von Donnersmarck",
        "release_year": 2006,
        "synopsis": "Assigned to wiretap a playwright's apartment in 1984 East Berlin, a cold secret-police officer gradually finds himself moved by the private art and love he monitors.",
        "genres": ["Drama", "Thriller", "Historical"],
        "vibe_tags": ["surveillance", "cold concrete", "paranoia", "quiet resilience", "moral weight", "slow burn", "heartbreaking"],
    },
    {
        "media_type": "movie",
        "external_id": "no-country-for-old-men-2007",
        "title": "No Country for Old Men",
        "creator": "Joel & Ethan Coen",
        "release_year": 2007,
        "synopsis": "A hunter stumbles upon cash at a desert shootout and unleashes a relentless, coin-tossing hitman across quiet West Texas motels while an aging sheriff watches helplessly.",
        "genres": ["Thriller", "Crime", "Neo-Western"],
        "vibe_tags": ["bleak", "sun-bleached bleak", "sparse", "dread", "cat and mouse", "unflinching", "minimalist"],
    },
    {
        "media_type": "movie",
        "external_id": "zodiac-2007",
        "title": "Zodiac",
        "creator": "David Fincher",
        "release_year": 2007,
        "synopsis": "A cartoonist, reporter, and pair of detectives lose years of their lives chasing coded letters from an elusive California killer who taunts the public from the shadows.",
        "genres": ["Thriller", "Crime", "Mystery"],
        "vibe_tags": ["obsessive", "grim detective", "slow burn", "rainy neo-noir", "paranoia", "unresolved", "late-night spiral"],
    },
    {
        "media_type": "movie",
        "external_id": "drive-2011",
        "title": "Drive",
        "creator": "Nicolas Winding Refn",
        "release_year": 2011,
        "synopsis": "A quiet Hollywood stunt driver moonlights as a getaway wheelman until a late-night favor for his neighbor drags him into a brutal neon-soaked underworld.",
        "genres": ["Crime", "Thriller", "Neo-Noir"],
        "vibe_tags": ["rainy neon melancholy", "synthwave night", "sparse", "night drive", "brooding", "minimalist", "stylish violence"],
    },
    {
        "media_type": "movie",
        "external_id": "her-2013",
        "title": "Her",
        "creator": "Spike Jonze",
        "release_year": 2013,
        "synopsis": "In a soft, sunlit near-future Los Angeles, a lonely letter writer grows deeply attached to an intuitive operating system learning what it feels like to be alive.",
        "genres": ["Sci-Fi", "Romance", "Drama"],
        "vibe_tags": ["soft loneliness", "warm nostalgia", "slow-burn heartbreak", "tender", "bittersweet", "existential", "rainy cozy"],
    },
    {
        "media_type": "movie",
        "external_id": "grand-budapest-hotel-2014",
        "title": "The Grand Budapest Hotel",
        "creator": "Wes Anderson",
        "release_year": 2014,
        "synopsis": "A devoted alpine concierge and his young lobby boy flee across a fictionalized Europe after being framed for murder involving a priceless Renaissance painting.",
        "genres": ["Comedy", "Adventure", "Mystery"],
        "vibe_tags": ["whimsical", "comfort watch", "nostalgic", "sharp wit", "quirky", "bittersweet", "found friendship"],
    },
    {
        "media_type": "movie",
        "external_id": "interstellar-2014",
        "title": "Interstellar",
        "creator": "Christopher Nolan",
        "release_year": 2014,
        "synopsis": "With Earth choking on blight, a former pilot leaves his daughter behind to cross a wormhole in search of habitable worlds across time, gravity, and grief.",
        "genres": ["Sci-Fi", "Adventure", "Drama"],
        "vibe_tags": ["cosmic scale", "emotional gut punch", "hopeful sci-fi", "epic", "wonder", "existential", "yearning"],
    },
    {
        "media_type": "movie",
        "external_id": "whiplash-2014",
        "title": "Whiplash",
        "creator": "Damien Chazelle",
        "release_year": 2014,
        "synopsis": "An ambitious young jazz drummer enrolls under a tyrannical conservatory conductor whose brutal obsession blurs the line between greatness and destruction.",
        "genres": ["Drama", "Music", "Thriller"],
        "vibe_tags": ["obsessive", "relentless", "high-tension", "burnout", "electric", "rivalry", "psychological"],
    },
    {
        "media_type": "movie",
        "external_id": "arrival-2016",
        "title": "Arrival",
        "creator": "Denis Villeneuve",
        "release_year": 2016,
        "synopsis": "A grieving linguist is drafted to decode alien language aboard hovering monolithic vessels, uncovering a perception of time that permanently alters her life.",
        "genres": ["Sci-Fi", "Drama", "Mystery"],
        "vibe_tags": ["quiet ache", "cosmic scale", "mind-bending puzzle", "somber", "wonder", "emotional gut punch", "slow burn"],
    },
    {
        "media_type": "movie",
        "external_id": "la-la-land-2016",
        "title": "La La Land",
        "creator": "Damien Chazelle",
        "release_year": 2016,
        "synopsis": "An aspiring actress and a stubborn jazz pianist chase big dreams through twilight Los Angeles, falling deeply in love as ambition slowly pulls them apart.",
        "genres": ["Romance", "Music", "Drama"],
        "vibe_tags": ["bittersweet", "slow-burn heartbreak", "dreamlike", "neon", "nostalgic", "yearning", "electric"],
    },
    {
        "media_type": "movie",
        "external_id": "blade-runner-2049-2017",
        "title": "Blade Runner 2049",
        "creator": "Denis Villeneuve",
        "release_year": 2017,
        "synopsis": "A replicant blade runner drifts through fog, snow, and glowing holograms after unearthing a buried secret that upends what it means to have a soul.",
        "genres": ["Sci-Fi", "Neo-Noir", "Mystery"],
        "vibe_tags": ["rainy neon melancholy", "solitude", "existential dread", "synthwave night", "slow burn", "dystopian", "winter light"],
    },
    {
        "media_type": "movie",
        "external_id": "parasite-2019",
        "title": "Parasite",
        "creator": "Bong Joon-ho",
        "release_year": 2019,
        "synopsis": "A resourceful unemployed family quietly infiltrates a wealthy household one role at a time, until a storm reveals a secret buried beneath the pristine living room.",
        "genres": ["Thriller", "Dark Comedy", "Drama"],
        "vibe_tags": ["dark humor", "twist", "high-tension", "moral tension", "sharp wit", "clever", "bleak comedy"],
    },
]


def seed_database() -> None:
    app = Flask(__name__)
    app.config.from_object(Config)
    db.init_app(app)

    with app.app_context():
        db.create_all()
        inserted = 0
        updated = 0

        for row in SEED_ITEMS:
            existing = db.session.scalar(
                select(MediaItem).where(
                    MediaItem.media_type == row["media_type"],
                    MediaItem.external_source == "seed",
                    MediaItem.external_id == row["external_id"],
                )
            )
            genres_json = json.dumps(row["genres"])
            vibe_tags_json = json.dumps(row["vibe_tags"])

            if existing is None:
                db.session.add(
                    MediaItem(
                        media_type=row["media_type"],
                        external_source="seed",
                        external_id=row["external_id"],
                        title=row["title"],
                        creator=row["creator"],
                        release_year=row["release_year"],
                        poster_url=None,
                        synopsis=row["synopsis"],
                        genres_json=genres_json,
                        vibe_tags_json=vibe_tags_json,
                    )
                )
                inserted += 1
            else:
                changed = (
                    existing.title != row["title"]
                    or existing.creator != row["creator"]
                    or existing.release_year != row["release_year"]
                    or existing.synopsis != row["synopsis"]
                    or existing.genres_json != genres_json
                    or existing.vibe_tags_json != vibe_tags_json
                )
                if changed:
                    existing.title = row["title"]
                    existing.creator = row["creator"]
                    existing.release_year = row["release_year"]
                    existing.synopsis = row["synopsis"]
                    existing.genres_json = genres_json
                    existing.vibe_tags_json = vibe_tags_json
                    updated += 1

        db.session.commit()

        counts = dict(
            db.session.execute(
                select(MediaItem.media_type, func.count()).group_by(MediaItem.media_type)
            ).all()
        )
        total = sum(counts.values())
        print(f"Seed complete: +{inserted} inserted, ~{updated} updated | DB totals: {counts} (total={total})")


if __name__ == "__main__":
    seed_database()
