package com.greenhouse.backend.sales.auction.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Fax sender numbers registered per auction house. Numbers are stored as digits only. */
@Repository
public class AuctionHouseFaxSenderRepository {

  private final JdbcClient jdbc;

  public AuctionHouseFaxSenderRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  public Optional<Long> houseOf(String senderNumber) {
    return jdbc.sql(
            "SELECT auction_house_id FROM auction_house_fax_senders WHERE sender_number = :number")
        .param("number", senderNumber)
        .query(Long.class)
        .optional();
  }

  public List<String> numbers(long auctionHouseId) {
    return jdbc.sql(
            """
        SELECT sender_number FROM auction_house_fax_senders
        WHERE auction_house_id = :house ORDER BY sender_number
        """)
        .param("house", auctionHouseId)
        .query(String.class)
        .list();
  }

  public List<Registration> registrations() {
    return jdbc.sql(
            """
        SELECT sender_number, auction_house_id FROM auction_house_fax_senders
        ORDER BY auction_house_id, sender_number
        """)
        .query((rs, index) -> new Registration(rs.getString(1), rs.getLong(2)))
        .list();
  }

  /** Replaces the numbers of one house. A number owned by another house violates the key. */
  public void replace(long auctionHouseId, List<String> numbers) {
    jdbc.sql("DELETE FROM auction_house_fax_senders WHERE auction_house_id = :house")
        .param("house", auctionHouseId)
        .update();
    for (var number : numbers) {
      jdbc.sql(
              """
          INSERT INTO auction_house_fax_senders (sender_number, auction_house_id)
          VALUES (:number, :house)
          """)
          .param("number", number)
          .param("house", auctionHouseId)
          .update();
    }
  }

  public record Registration(String senderNumber, long auctionHouseId) {}
}
