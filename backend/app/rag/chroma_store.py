import os
from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import Chroma

POLICIES_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "policies")
CHROMA_DB_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "chroma_db")

class PolicyRAG:
    def __init__(self):
        self.embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        self.vectorstore = None
        # Do not initialize instantly if we want to catch errors nicely, 
        # but let's try safely.
        try:
            self.initialize_vectorstore()
        except Exception as e:
            print(f"RAG Initialization Error: {e}")

    def initialize_vectorstore(self):
        if os.path.exists(CHROMA_DB_DIR) and len(os.listdir(CHROMA_DB_DIR)) > 0:
            self.vectorstore = Chroma(persist_directory=CHROMA_DB_DIR, embedding_function=self.embeddings)
        else:
            loader = DirectoryLoader(POLICIES_DIR, glob="*.txt", loader_cls=TextLoader)
            documents = loader.load()
            
            text_splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
            texts = text_splitter.split_documents(documents)
            
            if texts:
                self.vectorstore = Chroma.from_documents(texts, self.embeddings, persist_directory=CHROMA_DB_DIR)

    def retrieve_policies(self, query: str, k: int = 2):
        if not self.vectorstore:
            return []
        try:
            docs = self.vectorstore.similarity_search(query, k=k)
            return [doc.page_content for doc in docs]
        except Exception as e:
            print(f"Retrieve Error: {e}")
            return []

rag_system = PolicyRAG()
