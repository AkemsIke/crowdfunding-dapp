
import { useState, useEffect } from "react";
import { ethers } from "ethers";
import abi from "./abi.json";

const CONTRACT_ADDRESS = "0x280aB052703BD662A4C214907fd2D76E4e61bb27";

function App() {
  const [account, setAccount] = useState(null);
  const [network, setNetwork] = useState("");
  const [summary, setSummary] = useState(null);
  const [amountEth, setAmountEth] = useState("0.01");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", () => {
        setAccount(null);
      });
    }
  }, []);

  async function connectWallet() {
    try {
      if (!window.ethereum) {
        alert("MetaMask is required.");
        return;
      }
      const provider = new ethers.BrowserProvider(window.ethereum);
      const net = await provider.getNetwork();
      setNetwork(net.name || net.chainId.toString());
      const accounts = await provider.send("eth_requestAccounts", []);
      setAccount(accounts[0]);
      setStatus("Wallet connected.");
    } catch (err) {
      console.error(err);
      setStatus("Error connecting wallet: " + (err.shortMessage || err.message));
    }
  }

  function getContract(providerOrSigner) {
    return new ethers.Contract(CONTRACT_ADDRESS, abi, providerOrSigner);
  }

  async function loadSummary() {
    try {
      if (!window.ethereum) return;
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = getContract(provider);
      const res = await contract.getSummary();
      setSummary({
        goal: res.goal,
        deadlineTs: res.deadlineTs,
        raised: res.raised,
        reached: res.reached,
        withdrawn: res.isWithdrawn,
      });
    } catch (err) {
      console.error(err);
      setStatus("Error loading summary: " + (err.shortMessage || err.message));
    }
  }

  async function contributeTx() {
    try {
      if (!window.ethereum) {
        alert("MetaMask is required.");
        return;
      }
      setStatus("Sending contribution transaction... wait for MetaMask.");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = getContract(signer);
      const tx = await contract.contribute({
        value: ethers.parseEther(amountEth || "0.0"),
      });
      setStatus("Contribution tx sent. Hash: " + tx.hash);
      await tx.wait();
      setStatus("Contribution successful! Tx hash: " + tx.hash);
      await loadSummary();
    } catch (err) {
      console.error(err);
      setStatus("Contribution failed: " + (err.shortMessage || err.message));
    }
  }

  async function withdrawTx() {
    try {
      if (!window.ethereum) {
        alert("MetaMask is required.");
        return;
      }
      setStatus("Withdrawing funds... wait for MetaMask.");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = getContract(signer);
      const tx = await contract.withdraw();
      setStatus("Withdraw tx sent. Hash: " + tx.hash);
      await tx.wait();
      setStatus("Withdraw successful! Tx hash: " + tx.hash);
      await loadSummary();
    } catch (err) {
      console.error(err);
      setStatus("Withdraw failed: " + (err.shortMessage || err.message));
    }
  }

  async function refundTx() {
    try {
      if (!window.ethereum) {
        alert("MetaMask is required.");
        return;
      }
      setStatus("Requesting refund... wait for MetaMask.");
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = getContract(signer);
      const tx = await contract.refund({ gasLimit: 100000n });
      setStatus("Refund tx sent. Hash: " + tx.hash);
      const receipt = await tx.wait();
      if (receipt.status === 1) {
        setStatus("Refund successful! Tx hash: " + tx.hash);
      } else {
        setStatus("Refund failed on-chain. Tx hash: " + tx.hash);
      }
      await loadSummary();
    } catch (err) {
      console.error(err);

      const hash =
        err?.transaction?.hash ||
        err?.receipt?.transactionHash ||
        err?.transactionHash ||
        err?.info?.transactionHash ||
        err?.info?.receipt?.transactionHash ||
        "";

      const reason =
        err?.reason ||
        err?.shortMessage ||
        err?.info?.error?.message ||
        err?.message ||
        "unknown error";

      if (hash) {
        setStatus(
          `Refund tx reverted on-chain. Hash: ${hash}. Reason: ${reason}`
        );
      } else {
        setStatus("Refund failed before broadcast: " + reason);
      }
    }
  }

  function formatWei(wei) {
    try {
      return ethers.formatEther(wei) + " ETH";
    } catch {
      return wei?.toString() || "";
    }
  }

  return (
    <div
      style={{
        padding: "1.5rem",
        fontFamily: "system-ui, sans-serif",
        maxWidth: "800px",
        margin: "0 auto",
      }}
    >
      <h1>Crowdfunding dApp (Sepolia)</h1>

      <section
        style={{
          marginBottom: "1rem",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: "8px",
        }}
      >
        <button onClick={connectWallet}>Connect Wallet</button>
        <p>
          <strong>Account:</strong> {account || "(not connected)"}
        </p>
        <p>
          <strong>Network:</strong> {network || "(unknown)"}
        </p>
      </section>

      <section
        style={{
          marginBottom: "1rem",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: "8px",
        }}
      >
        <h2>Campaign Summary</h2>
        <button onClick={loadSummary}>Load Summary</button>
        {summary && (
          <ul>
            <li>Goal: {formatWei(summary.goal)}</li>
            <li>Raised: {formatWei(summary.raised)}</li>
            <li>Deadline (unix): {summary.deadlineTs.toString()}</li>
            <li>Goal Reached: {summary.reached ? "Yes" : "No"}</li>
            <li>Withdrawn: {summary.withdrawn ? "Yes" : "No"}</li>
          </ul>
        )}
      </section>

      <section
        style={{
          marginBottom: "1rem",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: "8px",
        }}
      >
        <h2>Contribute</h2>
        <label>
          Amount (ETH):{" "}
          <input
            value={amountEth}
            onChange={(e) => setAmountEth(e.target.value)}
            style={{ width: "100px" }}
          />
        </label>
        <br />
        <button onClick={contributeTx} style={{ marginTop: "0.5rem" }}>
          Contribute
        </button>
      </section>

      <section
        style={{
          marginBottom: "1rem",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: "8px",
        }}
      >
        <h2>Owner Actions</h2>
        <button onClick={withdrawTx} style={{ marginRight: "0.5rem" }}>
          Withdraw
        </button>
        <button onClick={refundTx}>Refund (for contributors)</button>
      </section>

      <section
        style={{
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: "8px",
        }}
      >
        <h2>Status / Logs</h2>
        <p>{status}</p>
      </section>
    </div>
  );
}

export default App;
