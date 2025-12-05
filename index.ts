
import { ChatGroq } from "@langchain/groq";
import { MemorySaver, MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { TavilySearch } from "@langchain/tavily";
import readline from "node:readline/promises";


/*
    1. Define node function
    2. Build the graph
    3. Compile and invoke the graph
*/

const checkpointer = new MemorySaver();

const tool = new TavilySearch({
    topic : "general",
    maxResults : 3
})

const tools : any = [
    tool
];

const toolNode = new ToolNode(tools);

const llm = new ChatGroq({
    model: "openai/gpt-oss-20b",
    temperature: 0,
    maxRetries : 2,
}).bindTools(tools);

function shouldContinue(state : any){

    const lastMessage = state.messages[state.messages.length -1];
    if (lastMessage.tool_calls.length > 0){
        return 'tools';
    }
    return '_end_'
}

async function callModel(state: any) {
    const response = await llm.invoke(state.messages);
    return {messages : [response]}
};

const workflow = new StateGraph(MessagesAnnotation)
    .addNode("agent", callModel)
    .addNode("tools", toolNode)
    .addEdge("tools", "agent")
    .addEdge("__start__", "agent")
    .addEdge("agent", "__end__")
    .addConditionalEdges("agent", shouldContinue);

const app = workflow.compile({checkpointer});

async function main() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    while (true) {
        const userInput = await rl.question("You : ");
        
        
        const finalState = await app.invoke({
            messages : [{role : 'human', content : userInput}],
        }, {configurable : {thread_id : "1"}})

        const lastMessage = finalState.messages[finalState.messages.length - 1];

        console.log(lastMessage?.content);

        if (userInput == "q") {
            break;
        }
    };

    rl.close();
}

main(); 