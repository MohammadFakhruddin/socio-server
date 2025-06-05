const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 5000;

app.use(cors())
app.use(express.json())


app.get('/', (req, res)=>{
    res.send('Social Developement server is on')
})

app.listen(port, ()=>{
    console.log(`The Sewrver is running on ${port}`);
})