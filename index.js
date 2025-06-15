const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion } = require('mongodb');
require('dotenv').config


app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.6thwqan.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri);

async function run() {
    try {
        await client.connect();

        const eventCollection = client.db("eventDB").collection("events");
        const joinedEventsCollection = client.db("eventDB").collection("joinedEvents");


        app.get("/", (req, res) => {
            res.send("Local Version");
        });
        // Get all events or filter by creatorEmail
        app.get("/events", async (req, res) => {
            const { creatorEmail } = req.query;
            const query = creatorEmail ? { creatorEmail } : {};
            const events = await eventCollection.find(query).toArray();
            res.send(events);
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

            if (!ObjectId.isValid(id)) {
                return res.status(400).send({ message: "Invalid event ID" });
            }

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

            const existingEvent = await eventCollection.findOne({
                _id: new ObjectId(id),
            });

            if (!existingEvent) {
                return res.status(404).send({ message: "Event not found" });
            }

            if (existingEvent.creatorEmail !== creatorEmail) {
                return res
                    .status(403)
                    .send({ message: "You are not authorized to update this event" });
            }

            const eventDate = new Date(date);
            if (eventDate <= new Date()) {
                return res.status(400).send({ message: "Date must be in the future" });
            }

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

            if (updateResult.modifiedCount === 1) {
                res.send({ message: "Event updated successfully" });
            } else {
                res.status(500).send({ message: "Failed to update event" });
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

        console.log("✅ MongoDB connected & server ready");
    } catch (err) {
        console.error(err);
    }
}
run();

app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});


