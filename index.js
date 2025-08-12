require('dotenv').config()
const express = require('express');
const cors = require('cors');
const app = express();
const jwt = require('jsonwebtoken')
const cookieParser = require('cookie-parser')
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');



app.use(cors({
    origin: ['https://socio-7ccb1.web.app'],
    credentials: true
}));
app.use(express.json());
app.use(cookieParser())

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.6thwqan.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri);

async function run() {
    try {
        // await client.connect();

        const eventCollection = client.db("eventDB").collection("events");
        const joinedEventsCollection = client.db("eventDB").collection("joinedEvents");
        const reviewCollection = client.db('eventDB').collection('reviews')

        // jwt token related api
        app.post('/jwt', (req, res) => {
            const { email } = req.body;
            const user = { email }
            const token = jwt.sign(user, process.env.JWT_ACCESS_SECRET, { expiresIn: '1hr' })

            res.cookie('token', token, {
                httpOnly: true,
                secure: false

            })

            res.send({ success: true })
        })

        app.get("/", (req, res) => {
            res.send("Local Version");
        });
        // Get all events or filter by creatorEmail
        app.get("/events", async (req, res) => {
            const { creatorEmail, eventType, search } = req.query;

            const query = {};

            if (creatorEmail) {
                query.creatorEmail = creatorEmail;
            }

            // Apply case-insensitive filter for eventType
            if (eventType && eventType !== "all") {
                query.eventType = { $regex: `^${eventType}$`, $options: "i" };
            }

            // Case-insensitive search in title
            if (search) {
                query.title = { $regex: search, $options: "i" };
            }

            try {
                const events = await eventCollection.find(query).toArray();
                res.send(events);
            } catch (error) {
                console.error("Error fetching events with filters", error);
                res.status(500).send({ message: "Failed to fetch events" });
            }
        });







        // Get event by ID
        app.get("/events/:id", async (req, res) => {
            const { id } = req.params;

            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid event ID" });
            }

            const event = await client
                .db("eventDB")
                .collection("events")
                .findOne({ _id: new ObjectId(id) });

            if (!event) {
                return res.status(404).send({ message: "Event not found" });
            }

            res.send(event);
        });


        // Create new event
        app.post("/events", async (req, res) => {
            const {
                title,
                description,
                eventType,
                thumbnail,
                location,
                date,
                creatorEmail,
            } = req.body;

            if (
                !title ||
                !description ||
                !eventType ||
                !thumbnail ||
                !location ||
                !date ||
                !creatorEmail
            ) {
                return res.status(400).send({ message: "Missing required fields" });
            }

            const eventDate = new Date(date);
            if (eventDate <= new Date()) {
                return res.status(400).send({ message: "Date must be in the future" });
            }

            const newEvent = {
                title,
                description,
                eventType,
                thumbnail,
                location,
                date,
                creatorEmail,
            };

            const result = await eventCollection.insertOne(newEvent);
            res.send(result);
        });



        // Update event by ID (only creator)
        app.put("/events/:id", async (req, res) => {
            const { id } = req.params;
            const {
                title,
                description,
                eventType,
                thumbnail,
                location,
                date,
                creatorEmail,
            } = req.body;

            // Validate ID format
            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid event ID" });
            }

            // Check all required fields
            if (
                !title ||
                !description ||
                !eventType ||
                !thumbnail ||
                !location ||
                !date ||
                !creatorEmail
            ) {
                return res.status(400).send({ message: "Missing required fields" });
            }

            try {
                const eventCollection = client.db("eventDB").collection("events");

                // Check if event exists
                const existingEvent = await eventCollection.findOne({ _id: new ObjectId(id) });

                if (!existingEvent) {
                    return res.status(404).send({ message: "Event not found" });
                }

                // Check creator match
                if (existingEvent.creatorEmail !== creatorEmail) {
                    return res.status(403).send({ message: "Unauthorized to update this event" });
                }

                // Check for future date
                const eventDate = new Date(date);
                if (eventDate <= new Date()) {
                    return res.status(400).send({ message: "Date must be in the future" });
                }

                // Proceed to update
                const updateResult = await eventCollection.updateOne(
                    { _id: new ObjectId(id) },
                    {
                        $set: {
                            title,
                            description,
                            eventType,
                            thumbnail,
                            location,
                            date,
                        },
                    }
                );

                // Return consistent response
                res.send({
                    matchedCount: updateResult.matchedCount,
                    modifiedCount: updateResult.modifiedCount,
                    message:
                        updateResult.modifiedCount > 0
                            ? "Event updated successfully"
                            : "No changes were made",
                });
            } catch (error) {
                console.error("Update error:", error);
                res.status(500).send({ message: "Internal server error" });
            }
        });


        // Delete event by ID (only creator)
        app.delete("/events/:id", async (req, res) => {
            const { id } = req.params;
            const { creatorEmail } = req.body;

            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid event ID" });
            }

            if (!creatorEmail) {
                return res.status(400).send({ message: "Missing creatorEmail" });
            }

            const existingEvent = await eventCollection.findOne({
                _id: new ObjectId(id),
            });

            if (!existingEvent) {
                return res.status(404).send({ message: "Event not found" });
            }

            if (existingEvent.creatorEmail !== creatorEmail) {
                return res
                    .status(403)
                    .send({ message: "You are not authorized to delete this event" });
            }

            const deleteResult = await eventCollection.deleteOne({
                _id: new ObjectId(id),
            });

            if (deleteResult.deletedCount === 1) {
                res.send({ message: "Event deleted successfully" });
            } else {
                res.status(500).send({ message: "Failed to delete event" });
            }
        });


        // Get joined events by user email
        app.get("/joined-events/:email", async (req, res) => {
            const { email } = req.params;
            console.log('inside application', req.cookies);

            try {
                const joined = await joinedEventsCollection.find({ userEmail: email }).toArray();

                const eventIds = joined.map(j => new ObjectId(j.eventId));

                if (!eventIds.length) {
                    return res.send([]);
                }

                const events = await eventCollection
                    .find({ _id: { $in: eventIds } })
                    .sort({ date: 1 })
                    .toArray();

                res.send(events);
            } catch (error) {
                console.error("Failed to fetch joined events:", error);
                res.status(500).send({ message: "Server error" });
            }
        });





        // Join an event
        app.post("/joined-events", async (req, res) => {
            const { eventId, userEmail } = req.body;

            if (!eventId || !userEmail) {
                return res.status(400).send({ message: "Missing eventId or userEmail" });
            }

            try {
                const existing = await joinedEventsCollection.findOne({ eventId, userEmail });

                if (existing) {
                    return res.status(409).send({ message: "Already joined" });
                }

                const result = await joinedEventsCollection.insertOne({ eventId, userEmail });

                if (result.insertedId) {
                    return res.status(201).send({ message: "Joined successfully" });
                } else {
                    return res.status(500).send({ message: "Failed to join event" });
                }
            } catch (error) {
                console.error("Error joining event:", error);
                res.status(500).send({ message: "Server error" });
            }
        });

        app.get('/reviews', async (req, res) => {
            try {
                const reviews = await reviewCollection.find().toArray();
                res.json(reviews);
            } catch (error) {
                res.status(500).json({ message: error.message });
            }
        });



        // console.log("✅ MongoDB connected & server ready");
    } catch (err) {
        console.error(err);
    }
}
run();

app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});


