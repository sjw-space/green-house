package com.greenhouse.backend.sales.auction.repository;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The aT wholesale market each auction house is collected from; one house per market. */
@Repository
public class AuctionHouseAtMarketRepository {

  private final JdbcClient jdbc;

  public AuctionHouseAtMarketRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** aT market code to auction house. */
  public Map<String, Long> houses() {
    var houses = new HashMap<String, Long>();
    jdbc.sql("SELECT at_market, auction_house_id FROM auction_house_at_markets")
        .query((rs, index) -> Map.entry(rs.getString(1), rs.getLong(2)))
        .list()
        .forEach(entry -> houses.put(entry.getKey(), entry.getValue()));
    return houses;
  }

  public Optional<String> marketOf(long auctionHouseId) {
    return jdbc.sql(
            "SELECT at_market FROM auction_house_at_markets WHERE auction_house_id = :house")
        .param("house", auctionHouseId)
        .query(String.class)
        .optional();
  }

  /** Links {@code market} to the house, or removes the house's market when it is null. */
  public void assign(long auctionHouseId, String market) {
    jdbc.sql("DELETE FROM auction_house_at_markets WHERE auction_house_id = :house")
        .param("house", auctionHouseId)
        .update();
    if (market == null) return;
    jdbc.sql(
            """
        INSERT INTO auction_house_at_markets (at_market, auction_house_id) VALUES (:market, :house)
        """)
        .param("market", market)
        .param("house", auctionHouseId)
        .update();
  }
}
